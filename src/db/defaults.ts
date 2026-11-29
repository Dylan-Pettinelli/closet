import type { Settings } from './types'

export const DEFAULT_SETTINGS: Settings = {
  categories: [
    {
      id: 'tops',
      name: 'Tops',
      role: 'top',
      subcategories: [
        't-shirt',
        'polo',
        'button-down',
        'oxford',
        'quarter-zip',
        'sweater',
        'sweatshirt',
        'hoodie',
        'henley',
        'tank',
      ],
    },
    {
      id: 'bottoms',
      name: 'Bottoms',
      role: 'bottom',
      subcategories: ['jeans', 'chinos', 'trousers', 'joggers', 'sweatpants', 'shorts', 'athletic shorts'],
    },
    {
      id: 'outerwear',
      name: 'Outerwear',
      role: 'outerwear',
      subcategories: [
        'jacket',
        'bomber',
        'denim jacket',
        'overshirt',
        'blazer',
        'coat',
        'puffer',
        'rain jacket',
        'vest',
      ],
    },
    {
      id: 'shoes',
      name: 'Shoes',
      role: 'shoes',
      subcategories: ['sneakers', 'running shoes', 'boots', 'chelsea boots', 'loafers', 'dress shoes', 'sandals'],
    },
    {
      id: 'accessories',
      name: 'Accessories',
      role: 'accessory',
      subcategories: ['watch', 'belt', 'cap', 'hat', 'sunglasses', 'bag', 'scarf'],
    },
  ],
  tags: ['work', 'gym', 'date', 'going out', 'weekend', 'travel', 'event'],
  bgRemoval: false,
}
