from django.contrib.auth.models import AnonymousUser, User
from django.core.checks import Warning
from django.test import RequestFactory, TestCase, override_settings

from accounts.checks import auth_bypass_check
from accounts.domain.exceptions import AccessDeniedException
from accounts.models import Employee
from accounts.permissions import IsAttendant, IsEmployee, IsManager, IsSameBranch
from accounts.services import AccountAccess


class BranchObject:
    def __init__(self, branch_id):
        self.branch_id = branch_id


class AccountPermissionsTests(TestCase):
    def setUp(self):
        self.factory = RequestFactory()
        self.manager_user = User.objects.create_user(username='manager')
        Employee.objects.create(
            user_id=self.manager_user.pk,
            full_name='Gerente',
            email='manager@example.test',
            role=Employee.Role.MANAGER,
            branch_id=1,
        )
        self.attendant_user = User.objects.create_user(username='attendant')
        Employee.objects.create(
            user_id=self.attendant_user.pk,
            full_name='Atendente',
            email='attendant@example.test',
            role=Employee.Role.ATTENDANT,
            branch_id=1,
        )

    def _request(self, user):
        request = self.factory.get('/')
        request.user = user
        return request

    @override_settings(GIRO_AUTH_BYPASS=True)
    def test_bypass_opens_every_permission(self):
        request = self._request(AnonymousUser())

        self.assertTrue(IsManager().has_permission(request, None))
        self.assertTrue(IsAttendant().has_permission(request, None))
        self.assertTrue(IsEmployee().has_permission(request, None))
        self.assertTrue(IsSameBranch().has_permission(request, None))
        self.assertTrue(IsSameBranch().has_object_permission(request, None, BranchObject(9)))

    @override_settings(GIRO_AUTH_BYPASS=False, DEBUG=True)
    def test_debug_alone_no_longer_opens_permissions(self):
        request = self._request(AnonymousUser())

        self.assertFalse(IsManager().has_permission(request, None))
        self.assertFalse(IsEmployee().has_permission(request, None))
        self.assertFalse(IsSameBranch().has_permission(request, None))

    @override_settings(GIRO_AUTH_BYPASS=False)
    def test_role_permissions_use_employee_record(self):
        manager = self._request(self.manager_user)
        attendant = self._request(self.attendant_user)

        self.assertTrue(IsManager().has_permission(manager, None))
        self.assertFalse(IsAttendant().has_permission(manager, None))
        self.assertTrue(IsAttendant().has_permission(attendant, None))
        self.assertFalse(IsManager().has_permission(attendant, None))
        self.assertTrue(IsEmployee().has_permission(manager, None))
        self.assertTrue(IsEmployee().has_permission(attendant, None))

    @override_settings(GIRO_AUTH_BYPASS=False)
    def test_user_without_employee_is_denied(self):
        outsider = self._request(User.objects.create_user(username='outsider'))

        self.assertFalse(IsEmployee().has_permission(outsider, None))
        self.assertFalse(IsManager().has_permission(outsider, None))

    @override_settings(GIRO_AUTH_BYPASS=False)
    def test_inactive_employee_is_denied(self):
        Employee.objects.filter(user_id=self.manager_user.pk).update(is_active=False)

        self.assertFalse(IsManager().has_permission(self._request(self.manager_user), None))

    @override_settings(GIRO_AUTH_BYPASS=False)
    def test_attendant_only_operates_in_own_branch(self):
        request = self._request(self.attendant_user)

        self.assertTrue(IsSameBranch().has_object_permission(request, None, BranchObject(1)))
        self.assertFalse(IsSameBranch().has_object_permission(request, None, BranchObject(2)))

    @override_settings(GIRO_AUTH_BYPASS=False)
    def test_manager_operates_in_any_branch(self):
        request = self._request(self.manager_user)

        self.assertTrue(IsSameBranch().has_object_permission(request, None, BranchObject(2)))

    @override_settings(GIRO_AUTH_BYPASS=False)
    def test_account_access_contract_follows_branch_rule(self):
        access = AccountAccess()

        self.assertTrue(access.can_operate_in_branch(self.attendant_user.pk, 1))
        self.assertFalse(access.can_operate_in_branch(self.attendant_user.pk, 2))
        self.assertTrue(access.can_operate_in_branch(self.manager_user.pk, 2))
        with self.assertRaises(AccessDeniedException):
            access.ensure_can_operate_in_branch(self.attendant_user.pk, 2)


class AuthBypassCheckTests(TestCase):
    @override_settings(GIRO_AUTH_BYPASS=False)
    def test_no_message_when_bypass_is_off(self):
        self.assertEqual(auth_bypass_check(None), [])

    @override_settings(GIRO_AUTH_BYPASS=True, DEBUG=True)
    def test_warns_when_bypass_is_on_in_development(self):
        messages = auth_bypass_check(None)

        self.assertIsInstance(messages[0], Warning)
        self.assertEqual(messages[0].id, 'accounts.W001')

    @override_settings(GIRO_AUTH_BYPASS=True, DEBUG=False)
    def test_warns_louder_when_bypass_is_on_outside_development(self):
        messages = auth_bypass_check(None)

        self.assertIsInstance(messages[0], Warning)
        self.assertEqual(messages[0].id, 'accounts.W002')
