import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DonsMaterielsComponent } from './dons-materiels.component';

describe('DonsMaterielsComponent', () => {
  let component: DonsMaterielsComponent;
  let fixture: ComponentFixture<DonsMaterielsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DonsMaterielsComponent]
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
