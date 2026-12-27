// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title PayGuardPolicyGuard
/// @notice Enforces per-tx & daily spending caps, session key expiry, 48-hour timelocked guardian recovery, and ECDSA Sunset Switch.
contract PayGuardPolicyGuard {
    uint256 public constant RECOVERY_DELAY = 48 hours;

    address public owner;
    address public guardian;
    address public account;

    uint256 public perTxCap;
    uint256 public dailyCap;
    uint256 public dailySpent;
    uint256 public lastResetDay;

    bool public ecdsaSunset;

    struct PendingRecovery {
        address newOwner;
        uint256 executeAfter;
        bool active;
    }

    PendingRecovery public pendingRecovery;

    mapping(address => uint256) public sessionKeyExpiry;

    error OnlyOwner();
    error OnlyGuardian();
    error OnlyAccountOrOwner();
    error ZeroAddress();
    error PerTxCapExceeded(uint256 amount, uint256 cap);
    error DailyCapExceeded(uint256 attempted, uint256 cap);
    error SessionKeyExpired(address key, uint256 expiry);
    error RecoveryNotActive();
    error RecoveryTimelockNotElapsed(uint256 currentTime, uint256 executeAfter);
    error EcdsaSunsetActive();

    event CapsUpdated(uint256 perTxCap, uint256 dailyCap);
    event AccountUpdated(address indexed newAccount);
    event SessionKeySet(address indexed key, uint256 expiry);
    event RecoveryQueued(address indexed newOwner, uint256 executeAfter);
    event RecoveryExecuted(address indexed oldOwner, address indexed newOwner);
    event RecoveryCancelled(address indexed newOwner);
    event EcdsaSunsetTriggered(uint256 timestamp);

    modifier onlyOwner() {
        if (msg.sender != owner) revert OnlyOwner();
        _;
    }

    modifier onlyGuardian() {
        if (msg.sender != guardian) revert OnlyGuardian();
        _;
    }

    modifier onlyAccountOrOwner() {
        if (msg.sender != account && msg.sender != owner) revert OnlyAccountOrOwner();
        _;
    }

    constructor(
        address _owner,
        address _guardian,
        address _account,
        uint256 _perTxCap,
        uint256 _dailyCap
    ) {
        if (_owner == address(0) || _guardian == address(0)) revert ZeroAddress();
        owner = _owner;
        guardian = _guardian;
        account = _account;
        perTxCap = _perTxCap;
        dailyCap = _dailyCap;
        lastResetDay = block.timestamp / 1 days;
    }

    function setAccount(address _account) external onlyOwner {
        if (_account == address(0)) revert ZeroAddress();
        account = _account;
        emit AccountUpdated(_account);
    }

    function setCaps(uint256 _perTxCap, uint256 _dailyCap) external onlyOwner {
        perTxCap = _perTxCap;
        dailyCap = _dailyCap;
        emit CapsUpdated(_perTxCap, _dailyCap);
    }

    function setSessionKey(address key, uint256 expiry) external onlyOwner {
        if (key == address(0)) revert ZeroAddress();
        sessionKeyExpiry[key] = expiry;
        emit SessionKeySet(key, expiry);
    }

    function isSessionKeyValid(address key) public view returns (bool) {
        uint256 expiry = sessionKeyExpiry[key];
        return expiry != 0 && block.timestamp <= expiry;
    }

    function checkAndRecordSpend(uint256 amount) external onlyAccountOrOwner {
        if (amount > perTxCap) {
            revert PerTxCapExceeded(amount, perTxCap);
        }

        uint256 currentDay = block.timestamp / 1 days;
        if (currentDay > lastResetDay) {
            dailySpent = 0;
            lastResetDay = currentDay;
        }

        uint256 newDailySpent = dailySpent + amount;
        if (newDailySpent > dailyCap) {
            revert DailyCapExceeded(newDailySpent, dailyCap);
        }

        dailySpent = newDailySpent;
    }

    function queueRecovery(address newOwner) external onlyGuardian {
        if (newOwner == address(0)) revert ZeroAddress();
        uint256 executeAfter = block.timestamp + RECOVERY_DELAY;
        pendingRecovery = PendingRecovery({
            newOwner: newOwner,
            executeAfter: executeAfter,
            active: true
        });
        emit RecoveryQueued(newOwner, executeAfter);
    }

    function executeRecovery() external {
        PendingRecovery memory rec = pendingRecovery;
        if (!rec.active) revert RecoveryNotActive();
        if (block.timestamp < rec.executeAfter) {
            revert RecoveryTimelockNotElapsed(block.timestamp, rec.executeAfter);
        }

        address oldOwner = owner;
        owner = rec.newOwner;
        delete pendingRecovery;
        emit RecoveryExecuted(oldOwner, owner);
    }

    function cancelRecovery() external onlyOwner {
        PendingRecovery memory rec = pendingRecovery;
        if (!rec.active) revert RecoveryNotActive();
        delete pendingRecovery;
        emit RecoveryCancelled(rec.newOwner);
    }

    function triggerEcdsaSunset() external onlyOwner {
        ecdsaSunset = true;
        emit EcdsaSunsetTriggered(block.timestamp);
    }

    function requireEcdsaAllowed() external view {
        if (ecdsaSunset) revert EcdsaSunsetActive();
    }
}

