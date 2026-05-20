/**
 * offlineRemedies.ts
 * Local disease → organic remedy map.
 * Used as: (1) standalone offline fallback when Plant.id is unreachable,
 *           (2) fallback remedy list when Plant.id returns no treatment data.
 *
 * All remedies are organic / low-cost / traditional-farming-friendly.
 */

export interface RemedyRecord {
  disease: string;
  remedies: string[];
  prevention: string[];
}

export const OFFLINE_REMEDIES: RemedyRecord[] = [
  {
    disease: 'Rice Blast',
    remedies: [
      'Spray 2% neem oil solution every 7 days',
      'Apply tricyclazole-based organic fungicide at visible lesions',
      'Use silicon-based foliar spray to strengthen cell walls',
      'Remove and burn severely infected leaves immediately',
    ],
    prevention: [
      'Use blast-resistant rice varieties (IR64, Samba Masuri)',
      'Avoid excess nitrogen fertilizer',
      'Maintain proper spacing (20×15 cm) for air circulation',
      'Avoid late-evening irrigation',
    ],
  },
  {
    disease: 'Wheat Rust',
    remedies: [
      'Apply neem oil spray (5 ml per litre) at first sign of rust',
      'Spray cow urine solution (1:10 diluted) weekly',
      'Remove severely rusted leaves and burn them away from the field',
      'Apply wood ash around the base of plants',
    ],
    prevention: [
      'Plant rust-resistant wheat varieties',
      'Sow at the recommended time to avoid peak rust conditions',
      'Avoid dense planting — maintain proper row spacing',
      'Rotate crops with legumes every alternate season',
    ],
  },
  {
    disease: 'Powdery Mildew',
    remedies: [
      'Spray baking soda solution (5g per litre of water with 2 drops soap)',
      'Mix 1 part milk with 9 parts water and spray weekly',
      'Apply sulfur dust (organic grade) early morning',
      'Spray diluted neem oil (2%) every 5–7 days',
    ],
    prevention: [
      'Improve air circulation between plants',
      'Avoid overhead watering — water at base level',
      'Remove infected leaf debris after harvest',
      'Choose resistant varieties when available',
    ],
  },
  {
    disease: 'Leaf Blight',
    remedies: [
      'Spray copper fungicide (Bordeaux mixture 1%) every 10 days',
      'Apply garlic extract spray (blend 100g garlic in 1L water, strain)',
      'Remove infected leaves and burn them',
      'Spray turmeric paste (2 tablespoons in 1L water) on affected areas',
    ],
    prevention: [
      'Use certified disease-free seeds',
      'Avoid overhead irrigation especially in evenings',
      'Maintain proper field drainage to avoid waterlogging',
      'Practice crop rotation with non-host crops',
    ],
  },
  {
    disease: 'Aphid Infestation',
    remedies: [
      'Spray garlic-chili mixture (blend 10 garlic cloves + 5 green chilis in 1L water)',
      'Apply neem oil spray (2 tablespoons per litre + 1 tsp liquid soap)',
      'Introduce ladybugs or lacewings as natural predators',
      'Use sticky yellow traps to monitor and reduce adult aphid population',
    ],
    prevention: [
      'Plant companion crops like marigold or mint nearby',
      'Avoid excess nitrogen fertilizer which promotes soft growth aphids prefer',
      'Inspect undersides of leaves regularly',
      'Encourage natural predators by avoiding broad-spectrum pesticides',
    ],
  },
  {
    disease: 'Bacterial Blight',
    remedies: [
      'Spray copper-based hydroxide solution (3g per litre)',
      'Apply Bordeaux mixture (1% concentration) on seedlings',
      'Remove and burn infected plant parts immediately',
      'Drench soil with biocontrol agent Pseudomonas fluorescens solution',
    ],
    prevention: [
      'Use disease-free, treated seeds',
      'Avoid wounding plants during weeding or cultivation',
      'Establish proper drainage to avoid waterlogging',
      'Sanitize farming tools between rows',
    ],
  },
  {
    disease: 'Fungal Infection',
    remedies: [
      'Spray neem oil solution (2%) every 7 days on affected areas',
      'Apply turmeric-neem paste (2 tbsp turmeric + 1 tsp neem oil in 1 cup water)',
      'Remove affected leaves — bag and dispose not compost',
      'Dust with wood ash to create alkaline surface unfavorable to fungi',
    ],
    prevention: [
      'Ensure proper drainage and avoid waterlogging',
      'Space plants adequately for air circulation',
      'Mulch to prevent soil-splash spread of spores',
      'Water in the morning so foliage dries by evening',
    ],
  },
  {
    disease: 'Nutrient Deficiency',
    remedies: [
      'Apply vermicompost (2 kg per square metre) to restore organic matter',
      'Spray diluted cow urine (1:10 ratio) as foliar feed weekly',
      'Add neem cake fertilizer to soil at root zone',
      'Apply banana peel compost tea for potassium boost',
    ],
    prevention: [
      'Test soil pH and nutrients annually',
      'Practice crop rotation to naturally restore soil nutrients',
      'Add green manure crops (like cowpea) between seasons',
      'Maintain soil organic matter with compost additions',
    ],
  },
  {
    disease: 'Pest Damage',
    remedies: [
      'Apply garlic-chili spray (blend and strain, spray in evening)',
      'Install sticky traps above canopy level',
      'Use pheromone traps for specific moth/beetle pests',
      'Spray neem seed kernel extract (NSKE) 5% solution',
    ],
    prevention: [
      'Practice crop rotation to break pest life cycles',
      'Use light traps at night to capture adult insects',
      'Plant trap crops (like marigold) around the field border',
      'Maintain field hygiene — remove crop residues after harvest',
    ],
  },
  {
    disease: 'Downy Mildew',
    remedies: [
      'Spray Bordeaux mixture (0.5%) at first symptom appearance',
      'Apply neem oil (3ml per litre) + garlic extract mixture',
      'Remove and destroy infected leaves and stems',
      'Spray trisodium phosphate solution (10g per litre) on seed beds',
    ],
    prevention: [
      'Avoid dense planting that traps humidity',
      'Water in the morning only',
      'Use resistant varieties where available',
      'Rotate away from host crops for 2+ seasons',
    ],
  },
  {
    disease: 'Mosaic Virus',
    remedies: [
      'Remove and destroy infected plants immediately to prevent spread',
      'Control aphid vectors by spraying neem oil (2%) weekly',
      'Apply garlic extract spray to repel insect vectors',
      'Spray mineral oil on foliage to create barrier against vector insects',
    ],
    prevention: [
      'Use virus-free, certified seed material',
      'Control weeds near field borders which harbor viruses',
      'Avoid field work when plants are wet',
      'Remove volunteer plants from previous season',
    ],
  },
  {
    disease: 'Root Rot',
    remedies: [
      'Apply Trichoderma viride bio-fungicide to soil (5g per plant base)',
      'Drench with Pseudomonas fluorescens solution (10g per litre)',
      'Remove affected plants and do not compost them',
      'Apply neem cake (100g per plant) around root zone',
    ],
    prevention: [
      'Ensure excellent soil drainage — avoid waterlogged conditions',
      'Reduce irrigation frequency in heavy soil',
      'Treat seeds with bio-fungicides before planting',
      'Avoid planting same crop family repeatedly',
    ],
  },
];

/**
 * Returns organic remedies for a given disease name.
 * Performs case-insensitive partial match.
 * Falls back to general care tips if no match found.
 */
export function getRemediesForDisease(diseaseName: string): string[] {
  const lower = diseaseName.toLowerCase();

  const match = OFFLINE_REMEDIES.find(
    (r) =>
      r.disease.toLowerCase().includes(lower) ||
      lower.includes(r.disease.toLowerCase())
  );

  if (match) {
    return [...match.remedies];
  }

  // Generic fallback
  return [
    'Monitor plant condition daily',
    'Ensure proper watering — avoid both drought and waterlogging',
    'Apply vermicompost to improve soil health',
    'Spray diluted neem oil (2%) as a general preventive measure',
    'Consult your local Krishi Vigyan Kendra (agricultural extension center)',
  ];
}

export default OFFLINE_REMEDIES;
