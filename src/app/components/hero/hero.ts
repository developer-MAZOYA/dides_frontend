import { MatIconModule } from '@angular/material/icon';
import { Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ANNOUNCEMENTS } from '../../data/announcements';

@Component({
  selector: 'app-hero',
  imports: [MatIconModule, RouterLink],
  templateUrl: './hero.html',
  styleUrl: './hero.scss',
})
export class HeroComponent {
  readonly slides = [
    { category: '2026/2027 admissions', title: 'Study at DIDES', description: 'Explore practical certificate and diploma programmes in community development and agricultural production in Dodoma.', image: 'https://dides.ac.tz/wp-content/uploads/2023/10/dides_41587_20221215142829_grad3.jpg', action: 'Apply for admission', path: '/portal/apply' },
    { category: 'Certificate and diploma', title: 'Community Development', description: 'Build practical skills for public service and community development.', image: 'https://dides.ac.tz/wp-content/uploads/2023/10/d4866cbf509bef5e.jpg', action: 'View programme', path: '/programmes', section: 'community-development' },
    { category: 'Certificate and diploma', title: 'Agriculture Production', description: 'Learn through class lessons, lab sessions, field trips and practical farm work.', image: 'https://dides.ac.tz/wp-content/uploads/2023/10/AG.jpg', action: 'View programme', path: '/programmes', section: 'agriculture-production' },
  ];
  readonly index = signal(0);
  readonly slide = computed(() => this.slides[this.index()]);
  readonly announcementIndex = signal(0);
  readonly announcement = computed(() => ANNOUNCEMENTS[this.announcementIndex()]);

  moveSlide(offset: number): void {
    this.index.update(index => (index + offset + this.slides.length) % this.slides.length);
  }

  moveAnnouncement(offset: number): void {
    this.announcementIndex.update(index => (index + offset + ANNOUNCEMENTS.length) % ANNOUNCEMENTS.length);
  }
}
