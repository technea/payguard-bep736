// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./PQVerifierLib.sol";
import "./PayGuardPolicyGuard.sol";

/// @notice Minimal ERC-4337 v0.7 PackedUserOperation struct.
struct PackedUserOperation {
    address sender;
    uint256 nonce;
    bytes initCode;
    bytes callData;
    bytes32 accountGasLimits;
    uint256 preVerificationGas;
    bytes32 gasFees;
    bytes paymasterAndData;
    bytes signature;
}

/// @title PayGuardPQAccount
/// @notice ERC-4337 v0.7 Post-Quantum Smart Account for BNB Chain (BEP-736).
contract PayGuardPQAccount {
    uint256 internal constant SIG_VALIDATION_SUCCESS = 0;
    uint256 internal constant SIG_VALIDATION_FAILED = 1;

    uint256 public constant TIER_1_ML_DSA = 1;
    uint256 public constant TIER_2_DUAL_PQ = 2;
    uint256 public constant COMMITMENT_ROTATION_DELAY = 48 hours;

    address public immutable entryPoint;
    PayGuardPolicyGuard public immutable policyGuard;

    /// @notice keccak256 commitment of the authorized post-quantum public key(s)
    bytes32 public pqPubKeyCommitment;
    uint256 public tier2Threshold;

    struct PendingCommitmentRotation {
        bytes32 newCommitment;
        uint256 executeAfter;
        bool active;
    }

    PendingCommitmentRotation public pendingCommitmentRotation;

    error OnlyEntryPoint();
    error OnlyOwner();
    error ZeroAddress();
    error InvalidChainId(uint256 current, uint256 expected);
    error RogueKeyCommitmentMismatch(bytes32 actual, bytes32 expected);
    error InvalidSignatureTier(uint8 tier);
    error ExecutionFailed();
    error PrefundTransferFailed();
    error CommitmentRotationNotActive();
    error CommitmentTimelockNotElapsed(uint256 currentTime, uint256 executeAfter);

    event AccountExecuted(address indexed target, uint256 value, bytes data);
    event PQCommitmentUpdated(bytes32 indexed newCommitment);
    event PQCommitmentRotationQueued(bytes32 indexed newCommitment, uint256 executeAfter);
    event PQCommitmentRotationCancelled(bytes32 indexed newCommitment);

    modifier onlyEntryPoint() {
        if (msg.sender != entryPoint) revert OnlyEntryPoint();
        _;
    }

    modifier onlyOwner() {
        if (msg.sender != policyGuard.owner()) revert OnlyOwner();
        _;
    }

    constructor(
        address _entryPoint,
        PayGuardPolicyGuard _policyGuard,
        bytes32 _pqPubKeyCommitment,
        uint256 _tier2Threshold
    ) {
        if (_entryPoint == address(0)) revert ZeroAddress();
        entryPoint = _entryPoint;
        policyGuard = _policyGuard;
        pqPubKeyCommitment = _pqPubKeyCommitment;
        tier2Threshold = _tier2Threshold;
    }

    receive() external payable {}

    /// @notice ERC-4337 v0.7 validateUserOp
    /// @dev Signature encoding:
    ///      Tier 1: abi.encode(uint8(1), bytes32 pubKeyCommitment, bytes mlDsaPayload)
    ///      Tier 2: abi.encode(uint8(2), bytes32 pubKeyCommitment, bytes mlDsaPayload, bytes slhDsaPayload)
    function validateUserOp(
        PackedUserOperation calldata userOp,
        bytes32, /* userOpHash */
        uint256 missingAccountFunds
    ) external onlyEntryPoint returns (uint256 validationData) {
        // Pay prefund to EntryPoint in native BNB if required
        if (missingAccountFunds > 0) {
            (bool paid, ) = payable(entryPoint).call{value: missingAccountFunds}("");
            if (!paid) revert PrefundTransferFailed();
        }

        (uint8 tier, bytes32 commitment) = abi.decode(userOp.signature, (uint8, bytes32));
        if (commitment != pqPubKeyCommitment) {
            revert RogueKeyCommitmentMismatch(commitment, pqPubKeyCommitment);
        }

        if (tier == TIER_1_ML_DSA) {
            (, , bytes memory mlDsaPayload) = abi.decode(userOp.signature, (uint8, bytes32, bytes));
            bool ok = PQVerifierLib.verifyMLDSA65(mlDsaPayload);
            return ok ? SIG_VALIDATION_SUCCESS : SIG_VALIDATION_FAILED;
        } else if (tier == TIER_2_DUAL_PQ) {
            (, , bytes memory mlDsaPayload, bytes memory slhDsaPayload) = abi.decode(
                userOp.signature,
                (uint8, bytes32, bytes, bytes)
            );
            bool ok1 = PQVerifierLib.verifyMLDSA65(mlDsaPayload);
            bool ok2 = PQVerifierLib.verifySLHDSA128s(slhDsaPayload);
            return (ok1 && ok2) ? SIG_VALIDATION_SUCCESS : SIG_VALIDATION_FAILED;
        } else {
            revert InvalidSignatureTier(tier);
        }
    }

    function execute(address target, uint256 value, bytes calldata data) external onlyEntryPoint {
        if (target == address(0)) revert ZeroAddress();
        if (value > 0) {
            policyGuard.checkAndRecordSpend(value);
        }
        emit AccountExecuted(target, value, data);
        (bool success, ) = target.call{value: value}(data);
        if (!success) revert ExecutionFailed();
    }

    /// @notice Immediate PQ commitment update — only callable via a PQ-authenticated EntryPoint UserOp.
    function updatePQCommitment(bytes32 newCommitment) external onlyEntryPoint {
        pqPubKeyCommitment = newCommitment;
        delete pendingCommitmentRotation;
        emit PQCommitmentUpdated(newCommitment);
    }

    /// @notice Queues a timelocked PQ commitment rotation (48h delay) so a compromised ECDSA owner cannot swap it immediately.
    function queuePQCommitmentUpdate(bytes32 newCommitment) external onlyOwner {
        uint256 executeAfter = block.timestamp + COMMITMENT_ROTATION_DELAY;
        pendingCommitmentRotation = PendingCommitmentRotation({
            newCommitment: newCommitment,
            executeAfter: executeAfter,
            active: true
        });
        emit PQCommitmentRotationQueued(newCommitment, executeAfter);
    }

    /// @notice Executes a queued PQ commitment rotation after the 48-hour timelock has elapsed.
    function executePQCommitmentUpdate() external {
        PendingCommitmentRotation memory pending = pendingCommitmentRotation;
        if (!pending.active) revert CommitmentRotationNotActive();
        if (block.timestamp < pending.executeAfter) {
            revert CommitmentTimelockNotElapsed(block.timestamp, pending.executeAfter);
        }
        pqPubKeyCommitment = pending.newCommitment;
        delete pendingCommitmentRotation;
        emit PQCommitmentUpdated(pending.newCommitment);
    }

    /// @notice Cancels a queued PQ commitment rotation during the 48-hour timelock window.
    function cancelPQCommitmentUpdate() external onlyOwner {
        PendingCommitmentRotation memory pending = pendingCommitmentRotation;
        if (!pending.active) revert CommitmentRotationNotActive();
        delete pendingCommitmentRotation;
        emit PQCommitmentRotationCancelled(pending.newCommitment);
    }
}
