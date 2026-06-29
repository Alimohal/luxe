import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FavtPage } from './favt.page';

describe('FavtPage', () => {
  let component: FavtPage;
  let fixture: ComponentFixture<FavtPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(FavtPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
