// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./BaseTest.t.sol";
import "../src/PayGuardPaymaster.sol";
import "../src/PayGuardStealthRegistry.sol";

contract PayGuardPRDModulesTest is BaseTest {
    PayGuardPaymaster internal paymaster;
    PayGuardStealthRegistry internal stealthRegistry;

    function setUp() public override {
        super.setUp();
        paymaster = new PayGuardPaymaster(address(entryPoint), owner);
        stealthRegistry = new PayGuardStealthRegistry();

        vm.prank(owner);
        paymaster.setAccountAllowed(address(pqAccount), true);
        vm.deal(address(paymaster), 2 ether);
    }

    function _packGasLimits(uint128 verificationGas, uint128 callGas) internal pure returns (bytes32) {
        return bytes32((uint256(verificationGas) << 128) | uint256(callGas));
    }

    function test_Paymaster_ValidatesAndSettlesPQUserOp() public {
        PackedUserOperation memory op;
        op.sender = address(pqAccount);
        op.accountGasLimits = _packGasLimits(200_000, 100_000);
        op.signature = new bytes(5294); // Tier 1 flag + 5293B ML-DSA-65

        vm.prank(address(entryPoint));
        (bytes memory ctx, uint256 validationData) = paymaster.validatePaymasterUserOp(
            op,
            bytes32(0),
            0.0001 ether
        );
        assertEq(validationData, 0);

        vm.prank(address(entryPoint));
        paymaster.postOp(0, ctx, 95_000 gwei, 1 gwei);
        assertEq(paymaster.accountSponsoredGas(address(pqAccount)), 95_000 gwei);
    }

    function test_Paymaster_RejectsDisallowedAccount() public {
        PackedUserOperation memory op;
        op.sender = makeAddr("stranger");
        op.accountGasLimits = _packGasLimits(200_000, 100_000);
        op.signature = new bytes(5294);

        vm.prank(address(entryPoint));
        vm.expectRevert(abi.encodeWithSelector(PayGuardPaymaster.AccountNotAllowed.selector, op.sender));
        paymaster.validatePaymasterUserOp(op, bytes32(0), 1000);
    }

    function test_Paymaster_RejectsShortPQSignature() public {
        PackedUserOperation memory op;
        op.sender = address(pqAccount);
        op.accountGasLimits = _packGasLimits(200_000, 100_000);
        op.signature = new bytes(65); // ECDSA-only rejected

        vm.prank(address(entryPoint));
        vm.expectRevert(abi.encodeWithSelector(PayGuardPaymaster.InvalidPQPayloadLength.selector, 65));
        paymaster.validatePaymasterUserOp(op, bytes32(0), 1000);
    }

    function test_Paymaster_RejectsLowVerificationGasLimit() public {
        PackedUserOperation memory op;
        op.sender = address(pqAccount);
        op.accountGasLimits = _packGasLimits(100_000, 100_000);
        op.signature = new bytes(7921); // Tier 2 flag + 7920B SLH-DSA-128s

        vm.prank(address(entryPoint));
        vm.expectRevert(
            abi.encodeWithSelector(
                PayGuardPaymaster.VerificationGasTooLow.selector,
                100_000,
                150_000
            )
        );
        paymaster.validatePaymasterUserOp(op, bytes32(0), 1000);
    }

    function test_StealthRegistry_PolicyAndRotationCommitments() public {
        bytes32 policyHash = keccak256("encrypted-policy-v1");
        bytes32 rotationHash = keccak256("ml-dsa-to-slh-dsa-rotation");

        vm.startPrank(address(pqAccount));
        stealthRegistry.commitEncryptedPolicy(policyHash);
        stealthRegistry.commitKeyRotation(rotationHash);
        stealthRegistry.announceStealthPayment(
            makeAddr("stealthRecipient"),
            keccak256("ephemeral-pub"),
            keccak256("encrypted-memo")
        );
        vm.stopPrank();

        assertEq(stealthRegistry.policyCommitments(address(pqAccount)), policyHash);
        assertEq(stealthRegistry.getRotationCount(address(pqAccount)), 1);
        assertEq(stealthRegistry.getAnnouncementCount(address(pqAccount)), 1);
    }
}

