import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

/**
 * Fails the test when requests were left unanswered. The TestBed is reset even then: a throwing
 * hook would otherwise skip Angular's own teardown and make every following test fail too.
 */
export function verifyNoOutstandingRequests(http: HttpTestingController): void {
  try {
    http.verify();
  } finally {
    TestBed.resetTestingModule();
  }
}
