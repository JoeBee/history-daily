import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { environment } from '@environments/environment';

const devOnlyGuard: CanActivateFn = () => {
    if (!environment.production) {
        return true;
    }
    return inject(Router).createUrlTree(['/']);
};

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
        canActivate: [devOnlyGuard],
        loadComponent: () => import('./components/errors/errors.component').then(m => m.ErrorsComponent)
    },
    {
        path: '**',
        redirectTo: ''
    }
];
