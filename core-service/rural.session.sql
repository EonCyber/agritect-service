-- Crop
INSERT INTO "Crop" (id, name)
VALUES ('crop_soja_01', 'Soja')
ON CONFLICT (name) DO NOTHING;

-- HarvestSeason
INSERT INTO "HarvestSeason" (id, year)
VALUES ('harvest_2025_01', 2025)
ON CONFLICT (year) DO NOTHING;

-- RuralProducer
INSERT INTO "RuralProducer" (id, "taxId", "taxIdType", name)
VALUES ('producer_001', '123.456.789-00', 'PF', 'João da Silva');

-- Farm
INSERT INTO "Farm" (id, "ruralProducerId", name, city, state, "totalAreaHectares", "arableAreaHectares", "vegetationAreaHectares")
VALUES ('farm_001', 'producer_001', 'Fazenda Boa Esperança', 'Ribeirão Preto', 'SP', 500.0, 350.0, 150.0);

-- Planting
INSERT INTO "Planting" (id, "farmId", "cropId", "harvestSeasonId")
VALUES ('planting_001', 'farm_001', 'crop_soja_01', 'harvest_2025_01');