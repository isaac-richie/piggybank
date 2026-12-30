// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/FlexiblePiggyBank.sol";
import "../src/MockUSDC.sol";
import "../src/MockWBTC.sol";

/// Duration rules specific to FlexiblePiggyBank. Shared vault behaviour is covered by
/// FlexiblePiggyBankBase.t.sol and FlexibleVaultInvariant.t.sol.
contract FlexiblePiggyBankTest is Test {
    FlexiblePiggyBank vault;
    MockUSDC usdc;
    MockWBTC wbtc;
    address user = makeAddr("user");

    uint256 constant USDC_100 = 100e6;

    function setUp() public {
        usdc = new MockUSDC();
        wbtc = new MockWBTC();
        vault = new FlexiblePiggyBank(address(usdc), address(wbtc));
        usdc.mint(user, 1_000e6);
        wbtc.mint(user, 1e8);
        vm.deal(user, 10 ether);
        vm.startPrank(user);
        usdc.approve(address(vault), type(uint256).max);
        wbtc.approve(address(vault), type(uint256).max);
        vm.stopPrank();
    }

    function testFuzz_customLockHoldsUntilExactlyTheChosenTime(uint256 duration) public {
        duration = bound(duration, vault.MIN_LOCK_DURATION(), vault.MAX_LOCK_DURATION());
        uint256 start = vm.getBlockTimestamp();
        uint256 balanceBefore = usdc.balanceOf(user);

        vm.startPrank(user);
        vault.depositUSDC(USDC_100, duration);
        assertEq(vault.getDeposit(user, 0).lockDuration, duration);

        vm.warp(start + duration - 1);
        assertFalse(vault.isDepositUnlocked(user, 0));
        vm.expectRevert(FlexiblePiggyBank.DepositNotUnlocked.selector);
        vault.withdraw(0);

        vm.warp(start + duration);
        assertTrue(vault.isDepositUnlocked(user, 0));
        vault.withdraw(0);
        vm.stopPrank();

        assertEq(usdc.balanceOf(user), balanceBefore);
        assertEq(vault.totalReservedUSDC(), 0);
    }

    function testFuzz_rejectsDurationsOutsideBounds(uint256 duration) public {
        vm.assume(duration < vault.MIN_LOCK_DURATION() || duration > vault.MAX_LOCK_DURATION());
        vm.startPrank(user);
        vm.expectRevert(FlexiblePiggyBank.InvalidLockDuration.selector);
        vault.depositUSDC(USDC_100, duration);
        vm.expectRevert(FlexiblePiggyBank.InvalidLockDuration.selector);
        vault.depositETH{value: 1 ether}(duration);
        vm.expectRevert(FlexiblePiggyBank.InvalidLockDuration.selector);
        vault.depositWBTC(1e6, duration);
        vm.stopPrank();
        assertEq(usdc.balanceOf(address(vault)), 0);
    }

    function test_originalPlansStillAccepted() public {
        uint256[] memory plans = vault.getValidLockDurations();
        assertEq(plans.length, 4);
        vm.startPrank(user);
        for (uint256 i = 0; i < plans.length; i++) {
            assertEq(plans[i], (i + 1) * 90 days);
            vault.depositUSDC(USDC_100, plans[i]);
        }
        vm.stopPrank();
        assertEq(vault.getActiveDepositCount(user), 4);
    }

    function test_customAndPlanLocksUnlockIndependently() public {
        uint256 start = vm.getBlockTimestamp();
        vm.startPrank(user);
        vault.depositETH{value: 1 ether}(60 days);
        vault.depositWBTC(1e6, 120 days);
        vault.depositUSDC(USDC_100, vault.LOCK_3_MONTHS());

        vm.warp(start + 60 days);
        vault.withdraw(0);
        vm.expectRevert(FlexiblePiggyBank.DepositNotUnlocked.selector);
        vault.withdraw(1);

        vm.warp(start + 90 days);
        vault.withdraw(2);
        vm.warp(start + 120 days);
        vault.withdraw(1);
        vm.stopPrank();
        assertEq(vault.getActiveDepositCount(user), 0);
    }

    function test_topUpKeepsTheChosenUnlockTime() public {
        uint256 start = vm.getBlockTimestamp();
        vm.startPrank(user);
        vault.depositUSDC(USDC_100, 60 days);
        vm.warp(start + 30 days);
        vault.topUpUSDC(0, USDC_100);
        vm.warp(start + 60 days);
        vault.withdraw(0);
        vm.stopPrank();
        assertEq(usdc.balanceOf(user), 1_000e6);
    }
}
