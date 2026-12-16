import { API_URL } from '../api-url';
import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Subject, tap } from 'rxjs';

export interface FinanceInput {
  amountDue?: number;
  registrationFee?: number | null;
  tuitionFee?: number | null;
  amountPaid: number;
  reference: string;
}

export interface RegistrationCharge {
  id: number;
  kind: 'FINE' | 'EXTENDED_FEES';
  description: string;
  amount: number;
  recordedAt: string;
  voidedAt?: string | null;
  voidReason?: string | null;
}

export interface Registration {
  id: number;
  name: string;
  email: string;
  programme: string;
  registrationNumber: string | null;
  yearOfStudy: number;
  startsOn: string;
  expiresOn: string;
  state: 'AWAITING_FINANCE' | 'BALANCE_DUE' | 'READY' | 'REGISTERED';
  finance: (FinanceInput & { amountDue: number; baseDue: number; completedAt?: string }) | null;
  charges: RegistrationCharge[];
  photoUploaded: boolean;
  certificatesVerified: boolean;
}

@Injectable({ providedIn: 'root' })
export class RegistrationService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_URL}/api/registration`;
  private readonly completion = new Subject<Registration>();
  readonly completed$ = this.completion.asObservable();

  mine() {
    return this.http.get<Registration>(this.url + '/me');
  }

  uploadPhoto(file: File) {
    const form = new FormData();
    form.set('photo', file);
    return this.http.put<Registration>(this.url + '/me/photo', form);
  }

  photo() {
    return this.http.get(this.url + '/me/photo', { responseType: 'blob' });
  }

  complete() {
    return this.http.post<Registration>(this.url + '/me/complete', {}).pipe(
      tap(record => this.completion.next(record)),
    );
  }

  queue() {
    return this.http.get<Registration[]>(this.url + '/finance');
  }

  addCharge(id: number, input: Pick<RegistrationCharge, 'kind' | 'description' | 'amount'>) {
    return this.http.post<Registration>(`${this.url}/finance/${id}/charges`, input);
  }

  voidCharge(id: number, chargeId: number, reason: string) {
    return this.http.put<Registration>(`${this.url}/finance/${id}/charges/${chargeId}/void`, { reason });
  }

  recordFinance(id: number, input: FinanceInput) {
    return this.http.put<Registration>(this.url + '/finance/' + id, input);
  }
}
