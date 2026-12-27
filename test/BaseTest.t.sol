// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Test.sol";
import "../src/PayGuardPolicyGuard.sol";
import "../src/PayGuardPQAccount.sol";
import "../src/PQVerifierLib.sol";

/// @notice Minimal EntryPoint v0.7 mock for deterministic offline BNB Chain UserOp testing.
contract MockEntryPointV07 {
    function handleOp(
        PackedUserOperation calldata userOp,
        address target,
        uint256 value,
        bytes calldata data,
        uint256 missingAccountFunds
    ) external returns (uint256 validationData) {
        PayGuardPQAccount account = PayGuardPQAccount(payable(userOp.sender));
        validationData = account.validateUserOp(userOp, keccak256(abi.encode(userOp)), missingAccountFunds);
        if (validationData == 0) {
            account.execute(target, value, data);
        }
    }

    receive() external payable {}
}

abstract contract BaseTest is Test {
    uint256 internal constant BSC_MAINNET_CHAIN_ID = 56;
    uint256 internal constant BSC_TESTNET_CHAIN_ID = 97;

    address internal constant PRECOMPILE_ML_DSA_65 = 0x0000000000000000000000000000000000000071;
    address internal constant PRECOMPILE_SLH_DSA_128s = 0x0000000000000000000000000000000000000072;

    uint256 internal constant ML_DSA_65_LEN = 5293;
    uint256 internal constant SLH_DSA_128S_LEN = 7920;

    // EVM bytecode: PUSH1 0x01 PUSH1 0x00 MSTORE PUSH1 0x20 PUSH1 0x00 RETURN (returns 32-byte uint256(1))
    bytes internal constant PRECOMPILE_RETURN_ONE = hex"600160005260206000f3";
    // EVM bytecode: PUSH1 0x00 PUSH1 0x00 MSTORE PUSH1 0x20 PUSH1 0x00 RETURN (returns 32-byte uint256(0))
    bytes internal constant PRECOMPILE_RETURN_ZERO = hex"600060005260206000f3";

    MockEntryPointV07 internal entryPoint;
    PayGuardPolicyGuard internal policyGuard;
    PayGuardPQAccount internal pqAccount;

    address internal owner = makeAddr("owner");
    address internal guardian = makeAddr("guardian");
    address internal recipient = makeAddr("recipient");

    bytes32 internal pqCommitment = keccak256("payguard-pq-pubkey-v1");
    uint256 internal constant PER_TX_CAP = 1 ether;
    uint256 internal constant DAILY_CAP = 3 ether;
    uint256 internal constant TIER2_THRESHOLD = 0.5 ether;

    function setUp() public virtual {
        vm.chainId(BSC_MAINNET_CHAIN_ID);

        // Etch BEP-736 precompile mocks returning 32-byte == 1
        vm.etch(PRECOMPILE_ML_DSA_65, PRECOMPILE_RETURN_ONE);
        vm.etch(PRECOMPILE_SLH_DSA_128s, PRECOMPILE_RETURN_ONE);

        entryPoint = new MockEntryPointV07();
        vm.prank(owner);
        policyGuard = new PayGuardPolicyGuard(owner, guardian, address(0), PER_TX_CAP, DAILY_CAP);

        pqAccount = new PayGuardPQAccount(
            address(entryPoint),
            policyGuard,
            pqCommitment,
            TIER2_THRESHOLD
        );

        vm.prank(owner);
        policyGuard.setAccount(address(pqAccount));

        vm.deal(address(pqAccount), 10 ether);
    }

    function _requireBNBChain() internal view {
        uint256 cid = vm.getChainId();
        if (cid != BSC_MAINNET_CHAIN_ID && cid != BSC_TESTNET_CHAIN_ID) {
            revert("Unsupported non-BNB chainId");
        }
    }

    function _buildTier1UserOp(bytes32 commitment) internal view returns (PackedUserOperation memory op) {
        bytes memory mlPayload = new bytes(ML_DSA_65_LEN);
        op.sender = address(pqAccount);
        op.signature = abi.encode(uint8(1), commitment, mlPayload);
    }

    function _buildTier2UserOp(bytes32 commitment) internal view returns (PackedUserOperation memory op) {
        bytes memory mlPayload = new bytes(ML_DSA_65_LEN);
        bytes memory slhPayload = new bytes(SLH_DSA_128S_LEN);
        op.sender = address(pqAccount);
        op.signature = abi.encode(uint8(2), commitment, mlPayload, slhPayload);
    }
}

