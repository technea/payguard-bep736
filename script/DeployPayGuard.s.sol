// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "../src/PayGuardPolicyGuard.sol";
import "../src/PayGuardPQAccount.sol";

contract DeployPayGuard is Script {
    // ERC-4337 v0.7 canonical EntryPoint
    address internal constant DEFAULT_ENTRY_POINT = 0x0000000071727De22E5E9d8BAf0edAc6f37da032;

    function run() external returns (PayGuardPolicyGuard policyGuard, PayGuardPQAccount pqAccount) {
        uint256 deployerKey = vm.envOr(
            "PRIVATE_KEY",
            uint256(0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80)
        );
        address deployer = vm.addr(deployerKey);

        address owner = vm.envOr("PAYGUARD_OWNER", deployer);
        address guardian = vm.envOr("PAYGUARD_GUARDIAN", deployer);
        address entryPoint = vm.envOr("ENTRY_POINT_V07", DEFAULT_ENTRY_POINT);
        uint256 perTxCap = vm.envOr("PAYGUARD_PER_TX_CAP", uint256(1 ether));
        uint256 dailyCap = vm.envOr("PAYGUARD_DAILY_CAP", uint256(3 ether));
        uint256 tier2Threshold = vm.envOr("PAYGUARD_TIER2_THRESHOLD", uint256(0.5 ether));
        bytes32 pqCommitment = vm.envOr("PAYGUARD_PQ_COMMITMENT", keccak256("payguard-pq-pubkey-v1"));

        vm.startBroadcast(deployerKey);

        policyGuard = new PayGuardPolicyGuard(
            owner,
            guardian,
            address(0),
            perTxCap,
            dailyCap
        );

        pqAccount = new PayGuardPQAccount(
            entryPoint,
            policyGuard,
            pqCommitment,
            tier2Threshold
        );

        if (owner == deployer) {
            policyGuard.setAccount(address(pqAccount));
        }

        vm.stopBroadcast();
    }
}

