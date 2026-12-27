// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./PayGuardPQAccount.sol";

/// @title PayGuardPaymaster
/// @notice ERC-4337 v0.7 Paymaster for sponsoring oversized BEP-736 post-quantum UserOp calldata gas
///         (ML-DSA-65 ~84k gas, SLH-DSA-128s ~126k gas) on BNB Smart Chain.
contract PayGuardPaymaster {
    address public immutable entryPoint;
    address public owner;

    // Exact BEP-736 calldata payload size guardrails (including 1-byte tier flag)
    uint256 public constant TIER_1_SIG_LEN = 5294; // 1B flag + 5293B ML-DSA-65
    uint256 public constant TIER_2_SIG_LEN = 7921; // 1B flag + 7920B SLH-DSA-128s
    uint256 public constant MIN_VERIFICATION_GAS_LIMIT = 150_000;

    uint256 public maxSponsorGasPerOp = 500_000;
    mapping(address => bool) public allowedAccounts;
    mapping(address => uint256) public accountSponsoredGas;

    error OnlyOwner();
    error OnlyEntryPoint();
    error ZeroAddress();
    error AccountNotAllowed(address account);
    error InvalidPQPayloadLength(uint256 actual);
    error VerificationGasTooLow(uint256 provided, uint256 minimum);
    error SponsorBudgetExceeded(uint256 actual, uint256 maxAllowed);
    error WithdrawFailed();

    event AccountAllowlistUpdated(address indexed account, bool allowed);
    event MaxSponsorGasUpdated(uint256 newMaxGas);
    event PaymasterDeposited(address indexed sender, uint256 amount);
    event PaymasterWithdrawn(address indexed to, uint256 amount);
    event UserOpSponsored(address indexed account, uint256 actualGasCost, uint256 maxCost);

    modifier onlyOwner() {
        if (msg.sender != owner) revert OnlyOwner();
        _;
    }

    modifier onlyEntryPoint() {
        if (msg.sender != entryPoint) revert OnlyEntryPoint();
        _;
    }

    constructor(address _entryPoint, address _owner) {
        if (_entryPoint == address(0) || _owner == address(0)) revert ZeroAddress();
        entryPoint = _entryPoint;
        owner = _owner;
    }

    receive() external payable {
        emit PaymasterDeposited(msg.sender, msg.value);
    }

    function setAccountAllowed(address account, bool allowed) external onlyOwner {
        if (account == address(0)) revert ZeroAddress();
        allowedAccounts[account] = allowed;
        emit AccountAllowlistUpdated(account, allowed);
    }

    function setMaxSponsorGasPerOp(uint256 newMaxGas) external onlyOwner {
        maxSponsorGasPerOp = newMaxGas;
        emit MaxSponsorGasUpdated(newMaxGas);
    }

    function deposit() external payable {
        emit PaymasterDeposited(msg.sender, msg.value);
    }

    function withdrawTo(address payable to, uint256 amount) external onlyOwner {
        if (to == address(0)) revert ZeroAddress();
        (bool ok, ) = to.call{value: amount}("");
        if (!ok) revert WithdrawFailed();
        emit PaymasterWithdrawn(to, amount);
    }

    /// @notice ERC-4337 v0.7 Paymaster validation hook for PQ UserOperations.
    function validatePaymasterUserOp(
        PackedUserOperation calldata userOp,
        bytes32, /* userOpHash */
        uint256 maxCost
    ) external onlyEntryPoint returns (bytes memory context, uint256 validationData) {
        if (!allowedAccounts[userOp.sender]) {
            revert AccountNotAllowed(userOp.sender);
        }

        // Enforce PQ calldata payload length (raw or ABI-encoded UserOp signatures)
        uint256 sigLen = userOp.signature.length;
        if (sigLen != TIER_1_SIG_LEN && sigLen != TIER_2_SIG_LEN && sigLen < TIER_1_SIG_LEN) {
            revert InvalidPQPayloadLength(sigLen);
        }

        // Extract verificationGasLimit (upper 128 bits of accountGasLimits)
        uint256 verificationGasLimit = uint256(uint128(bytes16(userOp.accountGasLimits)));
        if (verificationGasLimit < MIN_VERIFICATION_GAS_LIMIT) {
            revert VerificationGasTooLow(verificationGasLimit, MIN_VERIFICATION_GAS_LIMIT);
        }

        if (maxCost > maxSponsorGasPerOp * 1e9) {
            revert SponsorBudgetExceeded(maxCost, maxSponsorGasPerOp * 1e9);
        }

        context = abi.encode(userOp.sender, maxCost);
        validationData = 0; // valid
    }

    /// @notice ERC-4337 v0.7 Paymaster postOp settlement hook.
    function postOp(
        uint8, /* mode */
        bytes calldata context,
        uint256 actualGasCost,
        uint256 /* actualUserOpFeePerGas */
    ) external onlyEntryPoint {
        (address account, uint256 maxCost) = abi.decode(context, (address, uint256));
        accountSponsoredGas[account] += actualGasCost;
        emit UserOpSponsored(account, actualGasCost, maxCost);
    }
}

