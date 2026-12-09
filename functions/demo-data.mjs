// Annonces fictives de démonstration. Elles sont toujours marquées is_demo et ne représentent aucun bien réel.
// Les photos référencées sont des visuels d'illustration servis par le site (kind: 'demo').
import { nowIso, rows } from './http.mjs';

export const DEMO_LISTINGS = [
  {
    key: 'appartement-kipe',
    title: 'Appartement 3 pièces lumineux',
    description:
      "Annonce fictive de démonstration. Appartement de trois pièces au premier étage d'un immeuble récent, avec salon traversant, cuisine séparée et deux chambres. Quartier calme, proche des commodités.",
    commune: 'Ratoma',
    quartier: 'Kipé',
    property_type: 'appartement',
    price_gnf: 2500000,
    bedrooms: 2,
    bathrooms: 2,
    area_m2: 85,
    furnished: false,
    photos: ['demo/appartement-kipe-1.jpg', 'demo/appartement-kipe-2.jpg'],
  },
  {
    key: 'studio-dixinn',
    title: 'Studio meublé proche du centre',
    description:
      'Annonce fictive de démonstration. Studio entièrement meublé avec lit, bureau et kitchenette équipée. Idéal pour un étudiant ou un professionnel.',
    commune: 'Dixinn',
    quartier: 'Dixinn Centre',
    property_type: 'studio',
    price_gnf: 900000,
    bedrooms: 1,
    bathrooms: 1,
    area_m2: 32,
    furnished: true,
    photos: ['demo/studio-dixinn-1.jpg'],
  },
  {
    key: 'villa-nongo',
    title: 'Villa 4 chambres avec cour',
    description:
      "Annonce fictive de démonstration. Villa de plain-pied avec quatre chambres, un grand salon, une cour pavée et un parking. Convient à une famille.",
    commune: 'Ratoma',
    quartier: 'Nongo',
    property_type: 'villa',
    price_gnf: 4500000,
    bedrooms: 4,
    bathrooms: 3,
    area_m2: 220,
    furnished: false,
    photos: ['demo/villa-nongo-1.jpg', 'demo/villa-nongo-2.jpg'],
  },
  {
    key: 'appartement-matam',
    title: 'Appartement 2 pièces',
    description:
      'Annonce fictive de démonstration. Appartement de deux pièces avec une chambre, un salon et une salle de bain. Immeuble sécurisé, eau et électricité disponibles.',
    commune: 'Matam',
    quartier: 'Madina',
    property_type: 'appartement',
    price_gnf: 1200000,
    bedrooms: 1,
    bathrooms: 1,
    area_m2: 55,
    furnished: false,
    photos: ['demo/appartement-matam-1.jpg'],
  },
  {
    key: 'chambre-matoto',
    title: 'Chambre seule',
    description:
      'Annonce fictive de démonstration. Chambre individuelle dans une cour partagée, avec accès à une salle de bain commune. Loyer accessible.',
    commune: 'Matoto',
    quartier: 'Kissosso',
    property_type: 'chambre',
    price_gnf: 350000,
    bedrooms: 1,
    bathrooms: 1,
    area_m2: 18,
    furnished: false,
    photos: ['demo/chambre-matoto-1.jpg'],
  },
  {
    key: 'appartement-kaloum',
    title: 'Appartement 3 pièces proche du centre administratif',
    description:
      'Annonce fictive de démonstration. Appartement de trois pièces avec deux chambres, un espace repas et un balcon. Proche des administrations et des transports.',
    commune: 'Kaloum',
    quartier: 'Almamya',
    property_type: 'appartement',
    price_gnf: 1800000,
    bedrooms: 2,
    bathrooms: 1,
    area_m2: 70,
    furnished: false,
    photos: ['demo/appartement-kaloum-1.jpg'],
  },
];

// Insère les annonces fictives pour le compte indiqué. Les identifiants sont générés côté serveur.
export async function insertDemoListings(db, { ownerId, ownerRole }) {
  const now = nowIso();
  const created = [];
  for (const demo of DEMO_LISTINGS) {
    const id = crypto.randomUUID();
    const inserted = rows(await db.from('listings').insertIfAbsent({
      id,
      owner_id: ownerId,
      owner_role: ownerRole,
      title: demo.title,
      description: demo.description,
      // Le jeu de démonstration se situe dans la ville de Conakry.
      region: 'Conakry',
      prefecture: 'Conakry',
      commune: demo.commune,
      quartier: demo.quartier,
      property_type: demo.property_type,
      price_gnf: demo.price_gnf,
      bedrooms: demo.bedrooms,
      bathrooms: demo.bathrooms,
      area_m2: demo.area_m2,
      furnished: demo.furnished,
      contact_phone: '+224 620 00 00 00',
      whatsapp: true,
      status: 'published',
      is_demo: true,
      verified_at: now,
      verified_by: ownerId,
      created_at: now,
      updated_at: now,
    }, { onConflict: 'id' }).select('id'));
    if (inserted.length !== 1) throw new Error('demo_listing_unconfirmed');

    for (const [index, objectPath] of demo.photos.entries()) {
      rows(await db.from('listing_photos').insertIfAbsent({
        id: crypto.randomUUID(),
        listing_id: id,
        owner_id: ownerId,
        object_path: objectPath,
        kind: 'demo',
        status: 'ready',
        content_type: 'image/jpeg',
        size_bytes: null,
        sort_order: index,
        created_at: now,
      }, { onConflict: 'id' }).select('id'));
    }
    created.push(id);
  }
  return created;
}
