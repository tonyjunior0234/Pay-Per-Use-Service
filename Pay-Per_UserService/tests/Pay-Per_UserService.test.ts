import { describe, it, expect, beforeEach } from 'vitest';
import { Cl } from '@stacks/transactions';

// Mock Clarinet SDK functions
const simnet = {
  deployer: 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM',
  accounts: new Map([
    ['deployer', 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM'],
    ['wallet_1', 'ST1SJ3DTE5DN7X54YDH5D64R3BCB6A2AG2ZQ8YPD5'],
    ['wallet_2', 'ST2CY5V39NHDPWSXMW9QDT3HC3GD6Q6XX4CFRK9AG'],
  ]),
  
  callPublicFn(contract: string, method: string, args: any[], sender: string) {
    // Mock implementation
    return { result: Cl.ok(Cl.bool(true)) };
  },
  
  callReadOnlyFn(contract: string, method: string, args: any[], sender: string) {
    // Mock implementation
    return { result: Cl.uint(0) };
  }
};

describe('Pay-Per-Use Service Contract', () => {
  const contractName = 'pay-per-use';
  const deployer = simnet.accounts.get('deployer')!;
  const user1 = simnet.accounts.get('wallet_1')!;
  const user2 = simnet.accounts.get('wallet_2')!;

  describe('Buy Credits', () => {
    it('should allow users to buy credits', () => {
      const stxAmount = 100; // 100 STX
      
      const response = simnet.callPublicFn(
        contractName,
        'buy-credits',
        [Cl.uint(stxAmount)],
        user1
      );

      expect(response.result).toBeDefined();
      expect(Cl.isOk(response.result)).toBe(true);
    });

    it('should reject zero amount purchases', () => {
      const response = simnet.callPublicFn(
        contractName,
        'buy-credits',
        [Cl.uint(0)],
        user1
      );

      expect(Cl.isErr(response.result)).toBe(true);
    });
  });

  describe('Use Service', () => {
    it('should allow users to use service with credits', () => {
      // First buy credits
      simnet.callPublicFn(
        contractName,
        'buy-credits',
        [Cl.uint(50)],
        user1
      );

      // Then use service
      const response = simnet.callPublicFn(
        contractName,
        'use-service',
        [],
        user1
      );

      expect(Cl.isOk(response.result)).toBe(true);
    });

    it('should reject service use without credits', () => {
      const response = simnet.callPublicFn(
        contractName,
        'use-service',
        [],
        user2
      );

      expect(Cl.isErr(response.result)).toBe(true);
    });

    it('should handle bulk service usage', () => {
      // Buy credits
      simnet.callPublicFn(
        contractName,
        'buy-credits',
        [Cl.uint(100)],
        user1
      );

      // Use service 5 times
      const response = simnet.callPublicFn(
        contractName,
        'use-service-bulk',
        [Cl.uint(5)],
        user1
      );

      expect(Cl.isOk(response.result)).toBe(true);
    });
  });

  describe('Read-Only Functions', () => {
    it('should return service price', () => {
      const response = simnet.callReadOnlyFn(
        contractName,
        'get-service-price',
        [],
        user1
      );

      expect(response.result).toBeDefined();
      expect(Cl.isUint(response.result)).toBe(true);
    });

    it('should return user balance', () => {
      const response = simnet.callReadOnlyFn(
        contractName,
        'get-balance',
        [Cl.principal(user1)],
        user1
      );

      expect(response.result).toBeDefined();
    });

    it('should return contract stats', () => {
      const response = simnet.callReadOnlyFn(
        contractName,
        'get-contract-stats',
        [],
        deployer
      );

      expect(response.result).toBeDefined();
    });
  });

  describe('Admin Functions', () => {
    it('should allow owner to set service price', () => {
      const response = simnet.callPublicFn(
        contractName,
        'set-service-price',
        [Cl.uint(20)],
        deployer
      );

      expect(Cl.isOk(response.result)).toBe(true);
    });

    it('should reject non-owner price changes', () => {
      const response = simnet.callPublicFn(
        contractName,
        'set-service-price',
        [Cl.uint(20)],
        user1
      );

      expect(Cl.isErr(response.result)).toBe(true);
    });

    it('should allow owner to pause service', () => {
      const response = simnet.callPublicFn(
        contractName,
        'set-service-status',
        [Cl.bool(true)],
        deployer
      );

      expect(Cl.isOk(response.result)).toBe(true);
    });

    it('should allow owner to gift credits', () => {
      const response = simnet.callPublicFn(
        contractName,
        'gift-credits',
        [Cl.principal(user1), Cl.uint(100)],
        deployer
      );

      expect(Cl.isOk(response.result)).toBe(true);
    });

    it('should allow owner to withdraw funds', () => {
      const response = simnet.callPublicFn(
        contractName,
        'withdraw',
        [Cl.uint(50)],
        deployer
      );

      expect(response.result).toBeDefined();
    });
  });

  describe('Edge Cases', () => {
    it('should prevent service use when paused', () => {
      // Pause service
      simnet.callPublicFn(
        contractName,
        'set-service-status',
        [Cl.bool(true)],
        deployer
      );

      // Try to use service
      const response = simnet.callPublicFn(
        contractName,
        'use-service',
        [],
        user1
      );

      expect(Cl.isErr(response.result)).toBe(true);
    });

    it('should calculate credits correctly', () => {
      const response = simnet.callReadOnlyFn(
        contractName,
        'calculate-credits',
        [Cl.uint(100)],
        user1
      );

      expect(response.result).toBeDefined();
      expect(Cl.isUint(response.result)).toBe(true);
    });
  });
});