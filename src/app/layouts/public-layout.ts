import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TopBarComponent } from '../components/top-bar/top-bar';
import { NavbarComponent } from '../components/navbar/navbar';
import { FooterComponent } from '../components/footer/footer';

/** Header, navigation and footer for the public DIDES website only. */
@Component({
  selector: 'app-public-layout',
  imports: [RouterOutlet, TopBarComponent, NavbarComponent, FooterComponent],
  styles: [`:host { display: block; } .skip-site { position: fixed; top: .5rem; left: .5rem; z-index: 60; transform: translateY(-160%); background: var(--surface); padding: .6rem; } .skip-site:focus { transform: none; }`],
  template: `
    <a class="skip-site" href="#site-content">Skip to content</a>
    <app-top-bar />
    <app-navbar />

    <main id="site-content" tabindex="-1">
      <router-outlet />
    </main>

    <app-footer />
  `,
})
export class PublicLayoutComponent {}