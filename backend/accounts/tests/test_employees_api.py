from django.contrib.auth.models import User
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from accounts.models import Employee


@override_settings(GIRO_AUTH_BYPASS=False)
class EmployeeApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.manager_user = User.objects.create_user(username='marina')
        self.manager = Employee.objects.create(
            user_id=self.manager_user.pk,
            full_name='Marina Gerente',
            email='marina@example.test',
            role=Employee.Role.MANAGER,
            branch_id=1,
        )
        self.attendant_user = User.objects.create_user(username='paulo')
        self.attendant = Employee.objects.create(
            user_id=self.attendant_user.pk,
            full_name='Paulo Atendente',
            email='paulo@example.test',
            role=Employee.Role.ATTENDANT,
            branch_id=1,
        )
        self.client.force_authenticate(self.manager_user)

    def _create_payload(self, **overrides):
        payload = {
            'full_name': 'Rita Atendente',
            'email': 'rita@example.test',
            'role': 'ATTENDANT',
            'branch_id': 2,
            'username': 'rita',
            'password': 'Giro@Atende2026',
        }
        payload.update(overrides)
        return payload

    def test_manager_lists_employees(self):
        response = self.client.get('/api/accounts/employees')

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['count'], 2)
        self.assertEqual(response.data['results'][0]['full_name'], 'Marina Gerente')

    def test_attendant_cannot_manage_employees(self):
        self.client.force_authenticate(self.attendant_user)

        self.assertEqual(self.client.get('/api/accounts/employees').status_code, 403)
        response = self.client.post('/api/accounts/employees', self._create_payload(), format='json')
        self.assertEqual(response.status_code, 403)

    def test_create_employee_with_login(self):
        response = self.client.post('/api/accounts/employees', self._create_payload(), format='json')

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['role'], 'ATTENDANT')
        self.assertNotIn('password', response.data)
        user = User.objects.get(username='rita')
        self.assertTrue(user.check_password('Giro@Atende2026'))
        self.assertEqual(Employee.objects.get(email='rita@example.test').user_id, user.pk)

        login = APIClient().post(
            '/api/auth/login/',
            {'username': 'rita', 'password': 'Giro@Atende2026'},
            format='json',
        )
        self.assertEqual(login.status_code, 200)

    def test_duplicate_email_is_rejected(self):
        response = self.client.post(
            '/api/accounts/employees',
            self._create_payload(email='paulo@example.test'),
            format='json',
        )

        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.data['code'], 'DUPLICATE_EMPLOYEE')
        self.assertIn('email', response.data['fields'])

    def test_duplicate_username_is_rejected(self):
        response = self.client.post(
            '/api/accounts/employees',
            self._create_payload(username='paulo'),
            format='json',
        )

        self.assertEqual(response.status_code, 409)
        self.assertIn('username', response.data['fields'])

    def test_weak_password_is_rejected(self):
        response = self.client.post(
            '/api/accounts/employees',
            self._create_payload(password='123'),
            format='json',
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn('password', response.data['fields'])
        self.assertFalse(User.objects.filter(username='rita').exists())

    def test_invalid_role_is_rejected(self):
        response = self.client.post(
            '/api/accounts/employees',
            self._create_payload(role='ADMIN'),
            format='json',
        )

        self.assertEqual(response.status_code, 400)

    def test_update_role_and_branch(self):
        response = self.client.patch(
            f'/api/accounts/employees/{self.attendant.pk}',
            {'role': 'MANAGER', 'branch_id': 2},
            format='json',
        )

        self.assertEqual(response.status_code, 200)
        self.attendant.refresh_from_db()
        self.assertEqual(self.attendant.role, 'MANAGER')
        self.assertEqual(self.attendant.branch_id, 2)

    def test_manager_cannot_demote_self(self):
        response = self.client.patch(
            f'/api/accounts/employees/{self.manager.pk}',
            {'role': 'ATTENDANT'},
            format='json',
        )

        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.data['code'], 'SELF_MANAGEMENT_FORBIDDEN')

    def test_deactivate_blocks_access(self):
        response = self.client.delete(f'/api/accounts/employees/{self.attendant.pk}')

        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.data['is_active'])
        self.attendant_user.refresh_from_db()
        self.assertFalse(self.attendant_user.is_active)
        self.client.force_authenticate(self.attendant_user)
        self.assertEqual(self.client.get('/api/auth/me/').status_code, 403)

    def test_manager_cannot_deactivate_self(self):
        response = self.client.delete(f'/api/accounts/employees/{self.manager.pk}')

        self.assertEqual(response.status_code, 409)

    def test_unknown_employee_is_not_found(self):
        self.assertEqual(self.client.get('/api/accounts/employees/999').status_code, 404)
