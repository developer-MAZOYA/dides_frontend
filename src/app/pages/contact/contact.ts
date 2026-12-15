import { MatIconModule } from '@angular/material/icon';
import { Component } from '@angular/core';

@Component({
  imports: [MatIconModule],
  selector: 'app-contact',
  template: `
    <section class="container">
      <header class="public-page-heading">
        <div><h1>Contact DIDES</h1><p>Get help with admissions, programmes and college services.</p></div>
      </header>

      <div class="contact-grid p-grid">
        <div class="work-panel">
          <h2><mat-icon>place</mat-icon> Visit Us</h2>
          <p>
            Dodoma Institute of Development and Entrepreneurship Studies<br />
            P.O. Box 2032, Dodoma - Nzuguni
          </p>
        </div>

        <div class="work-panel">
          <h2><mat-icon>phone</mat-icon> Call Us</h2>
          <p>
            <strong>Admission Support:</strong>
            <a href="tel:+255679550047">+255 679 550 047</a>
          </p>
          <p>
            <strong>General Inquiries:</strong>
            <a href="tel:+255685506450">+255 685 506 450</a>
          </p>
        </div>

        <div class="work-panel">
          <h2><mat-icon>mail</mat-icon> Email Us</h2>
          <p><a href="mailto:info@dides.ac.tz">info@dides.ac.tz</a></p>
          <p><a href="mailto:didesvet@gmail.com">didesvet@gmail.com</a></p>
        </div>

        <div class="work-panel">
          <h2><mat-icon>schedule</mat-icon> Working Hours</h2>
          <p>Monday to Friday<br />08:00 AM to 05:00 PM</p>
        </div>
      </div>
    </section>
  `,
})
export class ContactComponent {}