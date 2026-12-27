// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "../BaseTest.t.sol";

contract PayGuardBNBChainTest is BaseTest {
    function test_BNBChainIdGuard_AcceptsMainnetAndTestnet() public {
        vm.chainId(BSC_MAINNET_CHAIN_ID);
        _requireBNBChain();

        vm.chainId(BSC_TESTNET_CHAIN_ID);
        _requireBNBChain();
    }

    function test_BNBChainIdGuard_RejectsWrongChainId() public {
        vm.chainId(1); // Ethereum Mainnet
        vm.expectRevert(bytes("Unsupported non-BNB chainId"));
        this.exposedRequireBNBChain();
    }

    function exposedRequireBNBChain() external view {
        _requireBNBChain();
    }

    function test_Precompile0x71_MalformedLengthReverts() public {
        bytes memory badPayload = new bytes(5292);
        vm.expectRevert(
            abi.encodeWithSelector(IPQVerifierLib.InvalidPayloadLength.selector, 5292, 5293, 5293)
        );
        PQVerifierLib.verifyMLDSA65(badPayload);
    }

    function test_Precompile0x72_MalformedLengthReverts() public {
        bytes memory badPayload = new bytes(7919);
        vm.expectRevert(
            abi.encodeWithSelector(IPQVerifierLib.InvalidPayloadLength.selector, 7919, 7920, 7920)
        );
        PQVerifierLib.verifySLHDSA128s(badPayload);
    }

    function test_Precompile0x71_NonOneReturnFailsValidation() public {
        vm.etch(PRECOMPILE_ML_DSA_65, PRECOMPILE_RETURN_ZERO);
        PackedUserOperation memory op = _buildTier1UserOp(pqCommitment);

        vm.prank(address(entryPoint));
        uint256 validationData = pqAccount.validateUserOp(op, bytes32(0), 0);
        assertEq(validationData, 1);
    }

    function test_Precompile0x71_ZeroByteReturnFailsValidation() public {
        vm.etch(PRECOMPILE_ML_DSA_65, hex"00");
        PackedUserOperation memory op = _buildTier1UserOp(pqCommitment);

        vm.prank(address(entryPoint));
        uint256 validationData = pqAccount.validateUserOp(op, bytes32(0), 0);
        assertEq(validationData, 1);
    }

    function test_NativeBNBPrefundInValidateUserOp() public {
        PackedUserOperation memory op = _buildTier1UserOp(pqCommitment);
        uint256 prefund = 0.05 ether;
        uint256 entryPointBalanceBefore = address(entryPoint).balance;

        vm.prank(address(entryPoint));
        uint256 validationData = pqAccount.validateUserOp(op, bytes32(0), prefund);

        assertEq(validationData, 0);
        assertEq(address(entryPoint).balance, entryPointBalanceBefore + prefund);
    }

    function test_OptionalBNBFork_WhenEnvSet() public {
        string memory rpcUrl = vm.envOr("BNB_RPC_URL", string(""));
        if (bytes(rpcUrl).length == 0) {
            // Deterministic offline skip when BNB_RPC_URL is not configured
            return;
        }
        uint256 forkId = vm.createSelectFork(rpcUrl);
        assertTrue(forkId >= 0);
        assertTrue(block.chainid == BSC_MAINNET_CHAIN_ID || block.chainid == BSC_TESTNET_CHAIN_ID);
    }
}

