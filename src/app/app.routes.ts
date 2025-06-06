import { Routes } from '@angular/router';
import { ErrorsComponent } from './components/errors/errors.component';

export const routes: Routes = [
    {
        path: '',
        loadComponent: () => import('./components/quiz/quiz.component').then(m => m.QuizComponent)
    },
    {
        path: 'results',
        loadComponent: () => import('./components/results/results.component').then(m => m.ResultsComponent)
    },
    {
        path: 'errors',
        component: ErrorsComponent
    },
    {
        path: '**',
        redirectTo: ''
    }
]; 