'use strict';

const roomInput = (b) => ({
  number: String(b.number).trim(),
  categoryId: Number(b.categoryId),
  title: b.title,
  description: b.description || '',
  pricePerNight: Number(b.pricePerNight),
  capacity: Number(b.capacity),
  floor: Number(b.floor) || 1,
  areaM2: b.areaM2 ? Number(b.areaM2) : null,
  imageUrl: b.imageUrl || null,
  isActive: b.isActive !== false,
  amenityIds: (b.amenityIds || []).map(Number),
});

const serviceInput = (b) => ({
  code: String(b.code).trim(),
  kind: b.kind || 'other',
  name: b.name,
  description: b.description || '',
  price: Number(b.price),
  pricingType: b.pricingType || 'per_stay',
  isActive: b.isActive !== false,
});

class AdminController {
  constructor({ adminService, bookingService, reportService }) {
    this.admin = adminService;
    this.bookings = bookingService;
    this.reports = reportService;
  }

  dashboard = async (_req, res) => res.json(await this.admin.dashboard());

  // номери
  rooms = async (_req, res) => res.json(await this.admin.listRooms());
  createRoom = async (req, res) => res.status(201).json(await this.admin.createRoom(roomInput(req.body)));
  updateRoom = async (req, res) => res.json(await this.admin.updateRoom(Number(req.params.id), roomInput(req.body)));
  deleteRoom = async (req, res) => res.json(await this.admin.deleteRoom(Number(req.params.id)));

  // довідники
  categories = async (_req, res) => res.json(await this.admin.listCategories());
  updateCategory = async (req, res) => res.json(await this.admin.updateCategory(Number(req.params.id), req.body));
  services = async (_req, res) => res.json(await this.admin.listServices());
  createService = async (req, res) => res.status(201).json(await this.admin.createService(serviceInput(req.body)));
  updateService = async (req, res) => res.json(await this.admin.updateService(Number(req.params.id), serviceInput(req.body)));
  amenities = async (_req, res) => res.json(await this.admin.listAmenities());
  createAmenity = async (req, res) => res.status(201).json(await this.admin.createAmenity(req.body));
  deleteAmenity = async (req, res) => { await this.admin.deleteAmenity(Number(req.params.id)); res.status(204).end(); };

  // бронювання та клієнти
  bookingsList = async (req, res) => res.json(await this.bookings.listAll(req.query));
  bookingAction = async (req, res) =>
    res.json(await this.bookings.changeStatus(req.user, Number(req.params.id), req.params.action));
  clients = async (_req, res) => res.json(await this.admin.listClients());

  // звіти
  reportTypes = async (_req, res) => res.json(this.reports.list());
  report = async (req, res) => {
    if (req.query.format === 'csv') {
      const csv = await this.reports.generateCsv(req.params.type, req.query);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="report-${req.params.type}.csv"`);
      return res.send(csv);
    }
    return res.json(await this.reports.generate(req.params.type, req.query));
  };
}
module.exports = AdminController;
