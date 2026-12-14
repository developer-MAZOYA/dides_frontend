import { Component, computed, forwardRef, input, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { TANZANIA_ADDRESSES } from './tanzania-addresses';

@Component({
  selector: 'app-address-fields',
  templateUrl: './address-fields.html',
  styleUrl: './address-fields.scss',
  providers: [{
    provide: NG_VALUE_ACCESSOR,
    useExisting: forwardRef(() => AddressFields),
    multi: true,
  }],
})
export class AddressFields implements ControlValueAccessor {
  readonly label = input.required<string>();
  readonly disabled = signal(false);
  readonly legacyAddress = signal('');
  readonly parts = signal(['', '', '', '', '']);
  readonly labels = ['Region', 'District', 'Ward', 'Street / village'];
  readonly options = computed(() => {
    const [region, district, ward] = this.parts();
    const districts = TANZANIA_ADDRESSES[region];
    const wards = districts?.[district];
    return [
      Object.keys(TANZANIA_ADDRESSES),
      Object.keys(districts ?? {}),
      Object.keys(wards ?? {}),
      wards?.[ward] ?? [],
    ];
  });

  private onChange: (value: string) => void = () => {};
  onTouched: () => void = () => {};

  writeValue(value: string | null): void {
    const address = value ?? '';
    const [region, district, ward, street, ...house] = address.split(', ');
    if (TANZANIA_ADDRESSES[region]?.[district]?.[ward]?.includes(street) && house.length) {
      this.parts.set([region, district, ward, street, house.join(', ')]);
      this.legacyAddress.set('');
    } else {
      this.parts.set(['', '', '', '', '']);
      this.legacyAddress.set(address);
    }
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.disabled.set(disabled);
  }

  change(index: number, value: string): void {
    const next = this.parts().map((part, position) =>
      position < index ? part : position === index ? value : '',
    );
    this.parts.set(next);
    this.legacyAddress.set('');
    const trimmed = next.map(part => part.trim());
    this.onChange(trimmed.every(Boolean) ? trimmed.join(', ') : '');
  }
}
