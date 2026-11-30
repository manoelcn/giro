from datetime import timedelta

from django.contrib.auth.models import User
from django.test import TestCase
from rest_framework.test import APIClient
from rest_framework_simplejwt.settings import api_settings

from accounts.models import Employee


class AuthApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(username='marina', password='senha-forte-123')
        Employee.objects.create(
            user_id=self.user.pk,
            full_name='Marina Gerente',
            email='marina@example.test',
            role=Employee.Role.MANAGER,
            branch_id=7,
        )

    def _login(self, username='marina', password='senha-forte-123'):
        return self.client.post(
            '/api/auth/login/',
            {'username': username, 'password': password},
            format='json',
        )

    def test_login_returns_access_and_refresh_tokens(self):
        response = self._login()

        self.assertEqual(response.status_code, 200)
        self.assertIn('access', response.data)
        self.assertIn('refresh', response.data)

    def test_access_token_lasts_eight_hours(self):
        self.assertEqual(api_settings.ACCESS_TOKEN_LIFETIME, timedelta(hours=8))

    def test_login_with_wrong_password_is_rejected(self):
        response = self._login(password='errada')

        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.data['code'], 'INVALID_CREDENTIALS')

    def test_refresh_returns_new_access_token(self):
        refresh = self._login().data['refresh']

        response = self.client.post('/api/auth/refresh/', {'refresh': refresh}, format='json')

        self.assertEqual(response.status_code, 200)
        self.assertIn('access', response.data)

    def test_me_returns_employee_profile_with_bearer_token(self):
        access = self._login().data['access']
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access}')

        response = self.client.get('/api/auth/me/')

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['user_id'], self.user.pk)
        self.assertEqual(response.data['full_name'], 'Marina Gerente')
        self.assertEqual(response.data['role'], 'MANAGER')
        self.assertEqual(response.data['branch_id'], 7)

    def test_me_requires_authentication(self):
        response = self.client.get('/api/auth/me/')

        self.assertEqual(response.status_code, 401)

    def test_me_denies_user_without_employee(self):
        outsider = User.objects.create_user(username='outsider', password='senha-forte-123')
        self.client.force_authenticate(user=outsider)

        response = self.client.get('/api/auth/me/')

        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.data['code'], 'ACCESS_DENIED')

    def test_me_denies_inactive_employee(self):
        Employee.objects.filter(user_id=self.user.pk).update(is_active=False)
        self.client.force_authenticate(user=self.user)

        response = self.client.get('/api/auth/me/')

        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.data['code'], 'ACCESS_DENIED')

    def test_rentals_endpoints_accept_jwt(self):
        access = self._login().data['access']
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access}')

        response = self.client.get('/api/rentals')

        self.assertEqual(response.status_code, 200)
