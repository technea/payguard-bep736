// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "../src/PayGuardPaymaster.sol";
import "../src/PayGuardStealthRegistry.sol";

contract DeployPRDModules is Script {
    address internal constant DEFAULT_ENTRY_POINT = 0x0000000071727De22E5E9d8BAf0edAc6f37da032;
    address internal constant DEFAULT_PQ_ACCOUNT = 0x6E64a252b1Ac9D9B20a83D5d438084F0424d6036;

    function run()
        external
        returns (PayGuardPaymaster paymaster, PayGuardStealthRegistry stealthRegistry)
    {
        uint256 deployerKey = vm.envOr(
            "PRIVATE_KEY",
            uint256(0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80)
        );
        address deployer = vm.addr(deployerKey);

        address owner = vm.envOr("PAYGUARD_OWNER", deployer);
        address entryPoint = vm.envOr("ENTRY_POINT_V07", DEFAULT_ENTRY_POINT);
        address pqAccount = vm.envOr("PAYGUARD_PQ_ACCOUNT", DEFAULT_PQ_ACCOUNT);

        vm.startBroadcast(deployerKey);

        paymaster = new PayGuardPaymaster(entryPoint, owner);
        stealthRegistry = new PayGuardStealthRegistry();

        if (owner == deployer) {
            paymaster.setAccountAllowed(pqAccount, true);
        }

        vm.stopBroadcast();
    }
}

