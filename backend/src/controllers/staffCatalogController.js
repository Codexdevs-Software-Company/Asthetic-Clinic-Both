// Staff: departments, services (treatments), doctors and their weekly hours.
import { Appointment, Department, Doctor, Service } from '../models/index.js';
import { logActivity } from '../services/activity.js';
import { publish } from '../services/events.js';
import { HttpError } from '../utils/http.js';
import { departmentInput, doctorInput, hoursInput, serviceInput } from '../validators.js';
import { departmentView, doctorView, serviceView } from './views.js';

const changed = (what) => publish('catalog', { what }, { staff: true });
const byId = async (Model, id, label) => {
  const d = await Model.findById(id);
  if (!d) throw new HttpError(404, 'not_found', `${label} not found.`);
  return d;
};

// ── Departments ───────────────────────────────────────────────
export async function departments(_req, res) {
  const [list, services, doctors] = await Promise.all([
    Department.find().sort({ sortOrder: 1, name: 1 }).lean(),
    Service.find().select('department').lean(),
    Doctor.find().select('department').lean(),
  ]);
  const count = (arr, id) => arr.filter((x) => String(x.department) === String(id)).length;
  res.json({ departments: list.map((d) => ({ ...departmentView(d), services: count(services, d._id), doctors: count(doctors, d._id) })) });
}
export async function createDepartment(req, res) {
  const d = await Department.create(departmentInput.parse(req.body));
  await logActivity(req.user, 'department.create', { entity: 'department', entityId: d._id, summary: d.name, ip: req.ip });
  changed('departments');
  res.status(201).json({ department: departmentView(d) });
}
export async function updateDepartment(req, res) {
  const d = await byId(Department, req.params.id, 'Department');
  Object.assign(d, departmentInput.partial().parse(req.body));
  await d.save();
  await logActivity(req.user, 'department.update', { entity: 'department', entityId: d._id, summary: d.name, ip: req.ip });
  changed('departments');
  res.json({ department: departmentView(d) });
}
export async function deleteDepartment(req, res) {
  const d = await byId(Department, req.params.id, 'Department');
  if ((await Service.exists({ department: d._id })) || (await Doctor.exists({ department: d._id }))) throw new HttpError(409, 'in_use', 'Treatments or doctors still belong to this department. Move them first, or mark the department inactive.');
  await d.deleteOne();
  await logActivity(req.user, 'department.delete', { entity: 'department', entityId: d._id, summary: d.name, ip: req.ip });
  changed('departments');
  res.json({ ok: true });
}

// ── Services ──────────────────────────────────────────────────
export async function services(_req, res) {
  const list = await Service.find().sort({ sortOrder: 1, name: 1 }).populate('department', 'name slug').lean();
  res.json({ services: list.map(serviceView) });
}
export async function createService(req, res) {
  const input = serviceInput.parse(req.body);
  await byId(Department, input.department, 'Department');
  const s = await Service.create(input);
  await logActivity(req.user, 'service.create', { entity: 'service', entityId: s._id, summary: s.name, ip: req.ip });
  changed('services');
  res.status(201).json({ service: serviceView(s) });
}
export async function updateService(req, res) {
  const input = serviceInput.partial().parse(req.body);
  if (input.department) await byId(Department, input.department, 'Department');
  const s = await byId(Service, req.params.id, 'Treatment');
  Object.assign(s, input);
  if (input.price === null) s.price = undefined;
  await s.save();
  await logActivity(req.user, 'service.update', { entity: 'service', entityId: s._id, summary: s.name, ip: req.ip });
  changed('services');
  res.json({ service: serviceView(s) });
}
export async function deleteService(req, res) {
  const s = await byId(Service, req.params.id, 'Treatment');
  if (await Appointment.exists({ service: s._id })) throw new HttpError(409, 'in_use', 'This treatment has appointments. Mark it inactive instead, so its history stays intact.');
  await s.deleteOne();
  await Doctor.updateMany({ services: s._id }, { $pull: { services: s._id } });
  await logActivity(req.user, 'service.delete', { entity: 'service', entityId: s._id, summary: s.name, ip: req.ip });
  changed('services');
  res.json({ ok: true });
}

// ── Doctors ───────────────────────────────────────────────────
export async function doctors(_req, res) {
  const list = await Doctor.find().sort({ sortOrder: 1, name: 1 }).populate('department', 'name slug').populate('services', 'name slug').lean();
  res.json({ doctors: list.map((d) => doctorView(d, { staff: true })) });
}
export async function doctor(req, res) {
  const d = await Doctor.findById(req.params.id).populate('department', 'name slug').populate('services', 'name slug').lean();
  if (!d) throw new HttpError(404, 'not_found', 'Doctor not found.');
  res.json({ doctor: doctorView(d, { staff: true }) });
}
async function checkRefs(input) {
  if (input.department) await byId(Department, input.department, 'Department');
  if (input.services?.length && (await Service.countDocuments({ _id: { $in: input.services } })) !== new Set(input.services).size) throw new HttpError(400, 'invalid_input', 'One of the chosen treatments does not exist.');
}
export async function createDoctor(req, res) {
  const input = doctorInput.parse(req.body);
  await checkRefs(input);
  const d = await Doctor.create(input);
  await logActivity(req.user, 'doctor.create', { entity: 'doctor', entityId: d._id, summary: d.name, ip: req.ip });
  changed('doctors');
  res.status(201).json({ doctor: doctorView(d, { staff: true }) });
}
export async function updateDoctor(req, res) {
  const input = doctorInput.partial().parse(req.body);
  await checkRefs(input);
  const d = await byId(Doctor, req.params.id, 'Doctor');
  Object.assign(d, input);
  await d.save();
  await logActivity(req.user, 'doctor.update', { entity: 'doctor', entityId: d._id, summary: d.name, ip: req.ip });
  changed('doctors');
  res.json({ doctor: doctorView(d, { staff: true }) });
}
/** Weekly hours, slot length and buffer. Staff may change these (admins manage everything else). */
export async function updateHours(req, res) {
  const input = hoursInput.parse(req.body);
  const d = await byId(Doctor, req.params.id, 'Doctor');
  Object.assign(d, input);
  await d.save();
  await logActivity(req.user, 'doctor.hours', { entity: 'doctor', entityId: d._id, summary: `${d.name}: weekly hours updated`, ip: req.ip });
  changed('doctors');
  res.json({ doctor: doctorView(d, { staff: true }) });
}
export async function deleteDoctor(req, res) {
  const d = await byId(Doctor, req.params.id, 'Doctor');
  if (await Appointment.exists({ doctor: d._id })) throw new HttpError(409, 'in_use', 'This doctor has appointments. Mark them inactive instead, so the history stays intact.');
  await d.deleteOne();
  await logActivity(req.user, 'doctor.delete', { entity: 'doctor', entityId: d._id, summary: d.name, ip: req.ip });
  changed('doctors');
  res.json({ ok: true });
}
