from django.test import SimpleTestCase

from accounts.domain.employee import Employee
from accounts.domain.exceptions import AccessDeniedException, InvalidRoleException
from accounts.domain.roles import AttendantRole, EmployeeRole, ManagerRole, role_for


def make_employee(role='ATTENDANT', branch_id=1, is_active=True):
    return Employee(
        employee_id=1,
        user_id=10,
        full_name='Paulo',
        email='paulo@example.test',
        role=role,
        branch_id=branch_id,
        is_active=is_active,
    )


class EmployeeRoleTests(SimpleTestCase):
    def test_role_for_returns_polymorphic_role(self):
        self.assertIsInstance(role_for('MANAGER'), ManagerRole)
        self.assertIsInstance(role_for('ATTENDANT'), AttendantRole)
        self.assertIsInstance(role_for('MANAGER'), EmployeeRole)

    def test_unknown_role_is_rejected(self):
        with self.assertRaises(InvalidRoleException):
            role_for('ADMIN')

    def test_manager_operates_in_any_branch(self):
        self.assertTrue(make_employee('MANAGER', branch_id=1).can_operate_in_branch(2))

    def test_attendant_operates_only_in_own_branch(self):
        attendant = make_employee('ATTENDANT', branch_id=1)

        self.assertTrue(attendant.can_operate_in_branch(1))
        self.assertFalse(attendant.can_operate_in_branch(2))

    def test_inactive_employee_cannot_operate_or_log_in(self):
        employee = make_employee('MANAGER', is_active=False)

        self.assertFalse(employee.can_operate_in_branch(1))
        with self.assertRaises(AccessDeniedException):
            employee.ensure_can_log_in()

    def test_only_manager_manages_employees_and_sees_billing(self):
        self.assertTrue(make_employee('MANAGER').role.can_manage_employees())
        self.assertTrue(make_employee('MANAGER').role.can_view_billing_report())
        self.assertFalse(make_employee('ATTENDANT').role.can_manage_employees())
        self.assertFalse(make_employee('ATTENDANT').role.can_view_billing_report())

    def test_change_role_swaps_behavior(self):
        employee = make_employee('ATTENDANT', branch_id=1)
        employee.change_role('MANAGER')

        self.assertTrue(employee.can_operate_in_branch(2))
