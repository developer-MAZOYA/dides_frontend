import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-programmes',
  imports: [RouterLink],
  templateUrl: './programmes.html',
  styleUrl: './programmes.scss',
})
export class ProgrammesComponent {
  readonly levels = ['Basic Technician Certificate', 'Technician Certificate', 'Ordinary Diploma'];
  readonly unavailableImages = new Set<string>();
  readonly programmes = [
    {
      id: 'community-development',
      department: 'Community Development',
      qualifications: this.levels,
      description: 'Training for community development practice at certificate and diploma level.',
      image: 'https://dides.ac.tz/wp-content/uploads/2023/10/d4866cbf509bef5e.jpg',
    },
    {
      id: 'agriculture-production',
      department: 'Agriculture Production',
      qualifications: this.levels,
      description: 'Practical agricultural training combining classroom, laboratory and field work.',
      image: 'https://dides.ac.tz/wp-content/uploads/2023/10/AG.jpg',
    },
    {
      id: 'short-courses',
      department: 'Short Courses',
      description: 'Entrepreneurship and other professional training for government and private sector workers.',
      image: 'https://dides.ac.tz/wp-content/uploads/2023/10/featured-course.jpg',
      qualifications: ['Professional training'],
    },
  ];
}
