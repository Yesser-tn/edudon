import { ComponentFixture, TestBed } from '@angular/core/testing';
import { testProviders } from '../../../../testing/test-providers';

import { DonsMaterielsComponent } from './dons-materiels.component';

describe('DonsMaterielsComponent', () => {
  let component: DonsMaterielsComponent;
  let fixture: ComponentFixture<DonsMaterielsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DonsMaterielsComponent],
      providers: testProviders
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(DonsMaterielsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
