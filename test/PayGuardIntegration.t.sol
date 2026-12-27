// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./BaseTest.t.sol";

contract PayGuardIntegrationTest is BaseTest {
    function test_EndToEnd_Tier1UserOpExecution() public {
        PackedUserOperation memory op = _buildTier1UserOp(pqCommitment);
        uint256 recipientBefore = recipient.balance;

        uint256 validationData = entryPoint.handleOp(op, recipient, 0.4 ether, "", 0.01 ether);
        assertEq(validationData, 0);
        assertEq(recipient.balance, recipientBefore + 0.4 ether);
        assertEq(policyGuard.dailySpent(), 0.4 ether);
    }

    function test_EndToEnd_Tier2DualSigExecution() public {
        PackedUserOperation memory op = _buildTier2UserOp(pqCommitment);
        uint256 recipientBefore = recipient.balance;

        uint256 validationData = entryPoint.handleOp(op, recipient, 1 ether, "", 0.01 ether);
        assertEq(validationData, 0);
        assertEq(recipient.balance, recipientBefore + 1 ether);
        assertEq(policyGuard.dailySpent(), 1 ether);
    }

    function test_EndToEnd_DailyCapAndRollover() public {
        PackedUserOperation memory op = _buildTier1UserOp(pqCommitment);

        // Spend 1 ether x 3 = 3 ether (reaches DAILY_CAP)
        entryPoint.handleOp(op, recipient, 1 ether, "", 0);
        entryPoint.handleOp(op, recipient, 1 ether, "", 0);
        entryPoint.handleOp(op, recipient, 1 ether, "", 0);

        // 4th spend on same day reverts
        vm.expectRevert(abi.encodeWithSelector(PayGuardPolicyGuard.DailyCapExceeded.selector, 3.5 ether, DAILY_CAP));
        entryPoint.handleOp(op, recipient, 0.5 ether, "", 0);

        // Advance 1 day -> daily cap resets
        vm.warp(block.timestamp + 1 days);
        uint256 validationData = entryPoint.handleOp(op, recipient, 0.5 ether, "", 0);
        assertEq(validationData, 0);
        assertEq(policyGuard.dailySpent(), 0.5 ether);
    }

    function test_EndToEnd_GuardianRecovery48hTimelock() public {
        address newOwner = makeAddr("newOwner");

        vm.prank(guardian);
        policyGuard.queueRecovery(newOwner);

        // Cannot execute before 48 hours
        vm.expectRevert(
            abi.encodeWithSelector(
                PayGuardPolicyGuard.RecoveryTimelockNotElapsed.selector,
                block.timestamp,
                block.timestamp + 48 hours
            )
        );
        policyGuard.executeRecovery();

        // Warp past 48 hours and execute
        vm.warp(block.timestamp + 48 hours);
        policyGuard.executeRecovery();
        assertEq(policyGuard.owner(), newOwner);
    }

    function test_EndToEnd_EcdsaSunsetSwitchBlocksLegacy() public {
        policyGuard.requireEcdsaAllowed();

        vm.prank(owner);
        policyGuard.triggerEcdsaSunset();

        vm.expectRevert(PayGuardPolicyGuard.EcdsaSunsetActive.selector);
        policyGuard.requireEcdsaAllowed();
    }

    function test_UpdatePQCommitment_DirectOwnerReverts() public {
        bytes32 newCommitment = keccak256("attacker-key");
        vm.prank(owner);
        vm.expectRevert(PayGuardPQAccount.OnlyEntryPoint.selector);
        pqAccount.updatePQCommitment(newCommitment);
    }

    function test_QueuePQCommitmentUpdate_NonOwnerRevertsOnlyOwner() public {
        bytes32 newCommitment = keccak256("attacker-key");
        vm.prank(makeAddr("attacker"));
        vm.expectRevert(PayGuardPQAccount.OnlyOwner.selector);
        pqAccount.queuePQCommitmentUpdate(newCommitment);
    }

    function test_TimelockedPQCommitmentRotation_BeforeAndAfter48h() public {
        bytes32 newCommitment = keccak256("rotated-pq-pubkey-v2");
        vm.prank(owner);
        pqAccount.queuePQCommitmentUpdate(newCommitment);

        // Cannot execute before 48h timelock
        vm.expectRevert(
            abi.encodeWithSelector(
                PayGuardPQAccount.CommitmentTimelockNotElapsed.selector,
                block.timestamp,
                block.timestamp + 48 hours
            )
        );
        pqAccount.executePQCommitmentUpdate();

        // After 48h, executes cleanly
        vm.warp(block.timestamp + 48 hours);
        pqAccount.executePQCommitmentUpdate();
        assertEq(pqAccount.pqPubKeyCommitment(), newCommitment);
    }

    function test_CancelPQCommitmentUpdate() public {
        bytes32 newCommitment = keccak256("cancelled-pq-pubkey");
        vm.prank(owner);
        pqAccount.queuePQCommitmentUpdate(newCommitment);

        vm.prank(owner);
        pqAccount.cancelPQCommitmentUpdate();

        vm.warp(block.timestamp + 48 hours);
        vm.expectRevert(PayGuardPQAccount.CommitmentRotationNotActive.selector);
        pqAccount.executePQCommitmentUpdate();
    }
}

