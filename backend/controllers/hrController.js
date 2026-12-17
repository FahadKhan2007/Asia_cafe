const Staff = require('../models/Staff');
const Attendance = require('../models/Attendance');
const ShiftSchedule = require('../models/ShiftSchedule');
const LeaveRequest = require('../models/LeaveRequest');
const PayrollRecord = require('../models/PayrollRecord');
const { toPaisa, fromPaisa } = require('../utils/money');
const { scopeByTenant } = require('../middleware/tenantMiddleware');
const { recordAudit } = require('../services/auditService');

const todayDateStr = () => new Date().toISOString().split('T')[0];

// @desc    Staff clock in for today's shift
// @route   POST /api/hr/attendance/clock-in
exports.clockIn = async (req, res, next) => {
  try {
    const staff = await Staff.findOne({ user: req.user._id });
    if (!staff) {
      return res.status(404).json({ success: false, message: 'No employee staff profile linked to this account' });
    }
    const date = req.body.date || todayDateStr();
    const existing = await Attendance.findOne({ staff: staff._id, date });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Already clocked in for this date' });
    }
    const record = await Attendance.create({
      tenantId: staff.tenantId || req.tenantId || null,
      branchId: staff.branchId || null,
      staff: staff._id,
      user: req.user._id,
      date,
      clockIn: new Date(),
      status: req.body.status || 'present',
      notes: req.body.notes || ''
    });
    res.status(201).json({ success: true, attendance: record });
  } catch (error) {
    next(error);
  }
};

// @desc    Staff clock out and calculate hours worked
// @route   POST /api/hr/attendance/clock-out
exports.clockOut = async (req, res, next) => {
  try {
    const staff = await Staff.findOne({ user: req.user._id });
    if (!staff) {
      return res.status(404).json({ success: false, message: 'No employee staff profile found' });
    }
    const date = req.body.date || todayDateStr();
    const record = await Attendance.findOne({ staff: staff._id, date });
    if (!record) {
      return res.status(404).json({ success: false, message: 'Clock-in record not found for today' });
    }
    if (record.clockOut) {
      return res.status(400).json({ success: false, message: 'Already clocked out today' });
    }
    record.clockOut = new Date();
    record.hoursWorked = Number(
      Math.max(0.1, (record.clockOut.getTime() - new Date(record.clockIn).getTime()) / 3600000).toFixed(2)
    );
    await record.save();
    res.json({ success: true, attendance: record });
  } catch (error) {
    next(error);
  }
};

// @desc    Get attendance logs (admin sees all, staff sees own)
// @route   GET /api/hr/attendance
exports.getAttendance = async (req, res, next) => {
  try {
    const isAdmin = ['admin', 'super_admin', 'restaurant_admin', 'manager'].includes(req.user.role);
    const filter = { ...scopeByTenant(req) };
    if (!isAdmin) filter.user = req.user._id;
    if (req.query.date) filter.date = req.query.date;

    const logs = await Attendance.find(filter)
      .populate({ path: 'staff', select: 'employeeCode role department' })
      .populate('user', 'name email')
      .sort({ date: -1, createdAt: -1 })
      .limit(100);
    res.json({ success: true, attendance: logs });
  } catch (error) {
    next(error);
  }
};

// @desc    List shift schedules
// @route   GET /api/hr/shifts
exports.getShifts = async (req, res, next) => {
  try {
    const shifts = await ShiftSchedule.find(scopeByTenant(req))
      .populate({ path: 'staff', populate: { path: 'user', select: 'name role' } })
      .sort({ date: -1 })
      .limit(100);
    res.json({ success: true, shifts });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a shift schedule entry
// @route   POST /api/hr/shifts
exports.createShift = async (req, res, next) => {
  try {
    const { staffId, date, shiftName = 'Full Day', startTime = '10:00', endTime = '22:00', station = 'General', notes = '' } = req.body;
    const shift = await ShiftSchedule.create({
      tenantId: req.tenantId || null,
      staff: staffId,
      date: date || todayDateStr(),
      shiftName,
      startTime,
      endTime,
      station,
      notes
    });
    res.status(201).json({ success: true, shift });
  } catch (error) {
    next(error);
  }
};

// @desc    List leave requests
// @route   GET /api/hr/leave
exports.getLeaveRequests = async (req, res, next) => {
  try {
    const isAdmin = ['admin', 'super_admin', 'restaurant_admin', 'manager'].includes(req.user.role);
    const filter = { ...scopeByTenant(req) };
    if (!isAdmin) filter.user = req.user._id;

    const leaves = await LeaveRequest.find(filter)
      .populate('user', 'name email role')
      .populate('staff', 'employeeCode department')
      .sort({ createdAt: -1 });
    res.json({ success: true, leaves });
  } catch (error) {
    next(error);
  }
};

// @desc    Submit leave request
// @route   POST /api/hr/leave
exports.submitLeaveRequest = async (req, res, next) => {
  try {
    const staff = await Staff.findOne({ user: req.user._id });
    if (!staff) {
      return res.status(404).json({ success: false, message: 'Staff profile required to request leave' });
    }
    const { leaveType = 'Casual', startDate, endDate, reason } = req.body;
    const leave = await LeaveRequest.create({
      tenantId: staff.tenantId || req.tenantId || null,
      staff: staff._id,
      user: req.user._id,
      leaveType,
      startDate,
      endDate,
      reason
    });
    res.status(201).json({ success: true, leave });
  } catch (error) {
    next(error);
  }
};

// @desc    Approve or reject leave request
// @route   PATCH /api/hr/leave/:id
exports.reviewLeaveRequest = async (req, res, next) => {
  try {
    const { status, reviewNote = '' } = req.body;
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be approved or rejected' });
    }
    const leave = await LeaveRequest.findOne({ _id: req.params.id, ...scopeByTenant(req) });
    if (!leave) return res.status(404).json({ success: false, message: 'Leave request not found' });

    leave.status = status;
    leave.reviewNote = reviewNote;
    leave.reviewedBy = req.user._id;
    await leave.save();

    if (status === 'approved') {
      await Staff.findByIdAndUpdate(leave.staff, { status: 'on_leave' });
    }

    res.json({ success: true, leave });
  } catch (error) {
    next(error);
  }
};

// @desc    Generate monthly payroll records in integer paisas for all active staff
// @route   POST /api/hr/payroll/generate
exports.generatePayroll = async (req, res, next) => {
  try {
    const month = String(req.body.month || new Date().toISOString().slice(0, 7)); // YYYY-MM
    const bonusPKR = Number(req.body.defaultBonusPKR || 0);
    const staffMembers = await Staff.find(scopeByTenant(req)).populate('user', 'name');
    const created = [];

    for (const st of staffMembers) {
      const monthLogs = await Attendance.find({
        staff: st._id,
        date: { $regex: `^${month}` }
      });

      const daysWorked = monthLogs.length;
      const totalHoursWorked = Number(
        monthLogs.reduce((sum, l) => sum + (Number(l.hoursWorked) || 0), 0).toFixed(2)
      );
      const baseSalaryPaisa = st.baseSalaryPaisa || 4500000;
      const bonusesPaisa = Math.max(0, toPaisa(bonusPKR));
      const overtimeHours = Math.max(0, totalHoursWorked - daysWorked * 8);
      const hourlyRatePaisa = Math.round(baseSalaryPaisa / (26 * 8));
      const overtimePayPaisa = Math.round(overtimeHours * hourlyRatePaisa * 1.5);
      const netPayPaisa = baseSalaryPaisa + overtimePayPaisa + bonusesPaisa;

      const rec = await PayrollRecord.findOneAndUpdate(
        { staff: st._id, month },
        {
          $setOnInsert: { status: 'draft', generatedBy: req.user._id },
          $set: {
            tenantId: st.tenantId || req.tenantId || null,
            daysWorked,
            totalHoursWorked,
            baseSalaryPaisa,
            overtimePayPaisa,
            bonusesPaisa,
            netPayPaisa
          }
        },
        { new: true, upsert: true }
      );
      created.push(rec);
    }

    await recordAudit({
      req,
      action: 'PAYROLL_GENERATED',
      entityType: 'PayrollRecord',
      updatedValues: { month, recordsCount: created.length }
    });

    res.status(201).json({ success: true, month, count: created.length, payroll: created });
  } catch (error) {
    next(error);
  }
};

// @desc    Get payroll records
// @route   GET /api/hr/payroll
exports.getPayroll = async (req, res, next) => {
  try {
    const filter = { ...scopeByTenant(req) };
    if (req.query.month) filter.month = req.query.month;

    const records = await PayrollRecord.find(filter)
      .populate({ path: 'staff', populate: { path: 'user', select: 'name email role' } })
      .sort({ month: -1, createdAt: -1 });

    res.json({
      success: true,
      payroll: records.map((r) => ({
        ...r.toObject(),
        baseSalaryPKR: fromPaisa(r.baseSalaryPaisa),
        overtimePayPKR: fromPaisa(r.overtimePayPaisa),
        bonusesPKR: fromPaisa(r.bonusesPaisa),
        deductionsPKR: fromPaisa(r.deductionsPaisa),
        netPayPKR: fromPaisa(r.netPayPaisa)
      }))
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Mark a payroll record as paid
// @route   PATCH /api/hr/payroll/:id/pay
exports.markPayrollPaid = async (req, res, next) => {
  try {
    const rec = await PayrollRecord.findOne({ _id: req.params.id, ...scopeByTenant(req) });
    if (!rec) return res.status(404).json({ success: false, message: 'Payroll record not found' });
    rec.status = 'paid';
    rec.paidAt = new Date();
    await rec.save();

    await recordAudit({
      req,
      action: 'PAYROLL_PAID',
      entityType: 'PayrollRecord',
      entityId: rec._id,
      updatedValues: { month: rec.month, netPayPKR: fromPaisa(rec.netPayPaisa) }
    });

    res.json({ success: true, record: rec });
  } catch (error) {
    next(error);
  }
};
