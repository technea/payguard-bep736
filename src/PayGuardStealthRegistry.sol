// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title PayGuardStealthRegistry
/// @notice Selective Visibility layer ("Public Settlement, Private Books") for PayGuard BEP-736.
///         Stores only opaque cryptographic commitments for encrypted spending policies,
///         key-rotation metadata, and ephemeral stealth receiving addresses.
contract PayGuardStealthRegistry {
    struct StealthAnnouncement {
        address stealthAddress;
        bytes32 ephemeralPubKeyHash;
        bytes32 encryptedMetadataHash;
        uint256 timestamp;
    }

    mapping(address => bytes32) public policyCommitments;
    mapping(address => bytes32[]) public rotationCommitments;
    mapping(address => StealthAnnouncement[]) private _announcements;

    error ZeroAddress();
    error ZeroCommitment();

    event PolicyCommitmentUpdated(address indexed account, bytes32 indexed commitment);
    event KeyRotationCommitted(address indexed account, bytes32 indexed rotationHash, uint256 index);
    event StealthPaymentAnnounced(
        address indexed account,
        address indexed stealthAddress,
        bytes32 ephemeralPubKeyHash,
        bytes32 encryptedMetadataHash
    );

    function commitEncryptedPolicy(bytes32 commitment) external {
        if (commitment == bytes32(0)) revert ZeroCommitment();
        policyCommitments[msg.sender] = commitment;
        emit PolicyCommitmentUpdated(msg.sender, commitment);
    }

    function commitKeyRotation(bytes32 rotationHash) external {
        if (rotationHash == bytes32(0)) revert ZeroCommitment();
        uint256 idx = rotationCommitments[msg.sender].length;
        rotationCommitments[msg.sender].push(rotationHash);
        emit KeyRotationCommitted(msg.sender, rotationHash, idx);
    }

    function announceStealthPayment(
        address stealthAddress,
        bytes32 ephemeralPubKeyHash,
        bytes32 encryptedMetadataHash
    ) external {
        if (stealthAddress == address(0)) revert ZeroAddress();
        if (ephemeralPubKeyHash == bytes32(0)) revert ZeroCommitment();

        _announcements[msg.sender].push(
            StealthAnnouncement({
                stealthAddress: stealthAddress,
                ephemeralPubKeyHash: ephemeralPubKeyHash,
                encryptedMetadataHash: encryptedMetadataHash,
                timestamp: block.timestamp
            })
        );

        emit StealthPaymentAnnounced(
            msg.sender,
            stealthAddress,
            ephemeralPubKeyHash,
            encryptedMetadataHash
        );
    }

    function getAnnouncementCount(address account) external view returns (uint256) {
        return _announcements[account].length;
    }

    function getAnnouncement(
        address account,
        uint256 index
    ) external view returns (StealthAnnouncement memory) {
        return _announcements[account][index];
    }

    function getRotationCount(address account) external view returns (uint256) {
        return rotationCommitments[account].length;
    }
}

