'use strict';

class CatalogController {
  constructor({ catalogService }) { this.catalog = catalogService; }
  list = async (req, res) => res.json(await this.catalog.search(req.query));
  get = async (req, res) => res.json(await this.catalog.getRoom(Number(req.params.id)));
  filters = async (_req, res) => res.json(await this.catalog.filters());
}
module.exports = CatalogController;
