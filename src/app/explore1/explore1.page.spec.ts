import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Explore1Page } from './explore1.page';

describe('Explore1Page', () => {
  let component: Explore1Page;
  let fixture: ComponentFixture<Explore1Page>;

  beforeEach(() => {
    fixture = TestBed.createComponent(Explore1Page);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
