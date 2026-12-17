import type { Product } from '../domain/product.js';
import { mulberry32 } from '../domain/random.js';

interface Template {
  category: string;
  subcategory: string;
  nouns: string[];
  brands: string[];
  price: [number, number];
  adjectives: string[];
  attrs: Record<string, (string | number)[]>;
  uses: string[];
}

const COLORS = ['preto', 'branco', 'azul', 'vermelho', 'cinza', 'verde', 'rosa', 'bege'];

const TEMPLATES: Template[] = [
  {
    category: 'Calçados', subcategory: 'Tênis esportivo',
    nouns: ['Tênis de Corrida', 'Tênis Running', 'Tênis Training', 'Tênis Caminhada'],
    brands: ['Nike', 'Adidas', 'Asics', 'Mizuno', 'Olympikus', 'Puma'],
    price: [149, 899], adjectives: ['leve', 'amortecido', 'respirável', 'confortável'],
    attrs: { tamanho: [36, 37, 38, 39, 40, 41, 42, 43, 44], cor: COLORS, peso: ['220g', '250g', '280g', '310g'] },
    uses: ['corrida', 'academia', 'caminhada', 'treino funcional'],
  },
  {
    category: 'Calçados', subcategory: 'Sapato social',
    nouns: ['Sapato Social', 'Sapato Oxford', 'Mocassim', 'Sapato Derby'],
    brands: ['Democrata', 'Ferracini', 'Pegada', 'Samello'],
    price: [179, 599], adjectives: ['elegante', 'em couro', 'clássico', 'confortável'],
    attrs: { tamanho: [37, 38, 39, 40, 41, 42, 43, 44], cor: ['preto', 'marrom', 'caramelo'], material: ['couro', 'couro sintético'] },
    uses: ['trabalho', 'casamento', 'eventos formais'],
  },
  {
    category: 'Informática', subcategory: 'Notebook',
    nouns: ['Notebook', 'Laptop', 'Ultrabook', 'Notebook Gamer'],
    brands: ['Dell', 'Lenovo', 'Acer', 'Samsung', 'Asus', 'HP'],
    price: [1899, 9999], adjectives: ['fino', 'potente', 'portátil', 'com bateria de longa duração'],
    attrs: {
      ram: ['8GB', '16GB', '32GB'],
      armazenamento: ['256GB SSD', '512GB SSD', '1TB SSD'],
      tela: ['14 polegadas', '15.6 polegadas', '16 polegadas'],
      processador: ['Intel Core i5', 'Intel Core i7', 'AMD Ryzen 5', 'AMD Ryzen 7'],
    },
    uses: ['faculdade', 'trabalho', 'jogos', 'programação', 'edição de vídeo'],
  },
  {
    category: 'Informática', subcategory: 'Periféricos',
    nouns: ['Mouse Sem Fio', 'Teclado Mecânico', 'Headset Gamer', 'Webcam Full HD', 'Mouse Gamer'],
    brands: ['Logitech', 'Razer', 'HyperX', 'Redragon', 'Multilaser'],
    price: [49, 899], adjectives: ['ergonômico', 'RGB', 'silencioso', 'sem fio'],
    attrs: { conexao: ['USB', 'Bluetooth', 'Wireless 2.4GHz'], cor: ['preto', 'branco'] },
    uses: ['home office', 'jogos', 'escritório', 'videochamadas'],
  },
  {
    category: 'Celulares', subcategory: 'Smartphone',
    nouns: ['Smartphone', 'Celular'],
    brands: ['Samsung', 'Motorola', 'Xiaomi', 'Apple', 'Realme'],
    price: [899, 8999], adjectives: ['com câmera tripla', '5G', 'com bateria de 5000mAh', 'tela AMOLED'],
    attrs: { armazenamento: ['128GB', '256GB', '512GB'], cor: COLORS, tela: ['6.1 polegadas', '6.5 polegadas', '6.7 polegadas'] },
    uses: ['fotos', 'redes sociais', 'jogos', 'trabalho'],
  },
  {
    category: 'Eletrodomésticos', subcategory: 'Cozinha',
    nouns: ['Air Fryer', 'Liquidificador', 'Cafeteira', 'Micro-ondas', 'Batedeira', 'Panela Elétrica de Arroz'],
    brands: ['Mondial', 'Philco', 'Britânia', 'Electrolux', 'Arno', 'Oster'],
    price: [99, 1299], adjectives: ['compacto', 'potente', 'fácil de limpar', 'com timer'],
    attrs: { voltagem: ['110V', '220V', 'bivolt'], capacidade: ['1L', '2L', '4L', '5.5L'], cor: ['preto', 'inox', 'branco', 'vermelho'] },
    uses: ['cozinha do dia a dia', 'preparo rápido', 'receitas saudáveis'],
  },
  {
    category: 'Moda', subcategory: 'Roupas',
    nouns: ['Camiseta Dry Fit', 'Jaqueta Corta-Vento', 'Calça Legging', 'Moletom com Capuz', 'Bermuda de Tactel', 'Camisa Social'],
    brands: ['Hering', 'Nike', 'Adidas', 'Lupo', 'Reserva', 'Track&Field'],
    price: [39, 499], adjectives: ['confortável', 'de secagem rápida', 'slim', 'básico'],
    attrs: { tamanho: ['P', 'M', 'G', 'GG'], cor: COLORS, tecido: ['algodão', 'poliéster', 'elastano'] },
    uses: ['academia', 'dia a dia', 'corrida', 'trabalho', 'frio'],
  },
  {
    category: 'Casa', subcategory: 'Móveis',
    nouns: ['Cadeira de Escritório', 'Mesa para Computador', 'Estante', 'Cadeira Gamer', 'Poltrona'],
    brands: ['Tok&Stok', 'Madesa', 'Flexform', 'DT3', 'Mobly'],
    price: [199, 2499], adjectives: ['ergonômica', 'resistente', 'moderna', 'reclinável'],
    attrs: { material: ['madeira', 'MDF', 'metal', 'tecido', 'couro sintético'], cor: ['preto', 'branco', 'cinza', 'madeira natural'] },
    uses: ['home office', 'sala', 'quarto', 'escritório'],
  },
  {
    category: 'Esporte', subcategory: 'Fitness',
    nouns: ['Halter', 'Tapete de Yoga', 'Corda de Pular', 'Kettlebell', 'Faixa Elástica', 'Garrafa Térmica'],
    brands: ['Kikos', 'Acte', 'Poker', 'Speedo', 'Stanley'],
    price: [29, 699], adjectives: ['antiderrapante', 'resistente', 'portátil', 'emborrachado'],
    attrs: { peso: ['1kg', '2kg', '5kg', '8kg', '12kg'], cor: COLORS },
    uses: ['academia', 'treino em casa', 'yoga', 'pilates'],
  },
];

function pick<T>(rnd: () => number, arr: readonly T[]): T {
  return arr[Math.floor(rnd() * arr.length)]!;
}

/** Gera catálogo sintético determinístico: mesma seed ⇒ mesmo catálogo. */
export function generateCatalog(count: number, seed = 42): Product[] {
  const rnd = mulberry32(seed);
  const products: Product[] = [];
  for (let i = 0; i < count; i++) {
    const t = pick(rnd, TEMPLATES);
    const brand = pick(rnd, t.brands);
    const noun = pick(rnd, t.nouns);
    const adj = pick(rnd, t.adjectives);
    const attributes: Record<string, string | number> = {};
    for (const [k, values] of Object.entries(t.attrs)) attributes[k] = pick(rnd, values);
    const use = pick(rnd, t.uses);
    const model = `${String.fromCharCode(65 + Math.floor(rnd() * 26))}${Math.floor(rnd() * 900 + 100)}`;
    const [lo, hi] = t.price;
    const price = Math.round((lo + rnd() * (hi - lo)) * 100) / 100;
    const cor = attributes.cor ? ` ${attributes.cor}` : '';
    const attrText = Object.entries(attributes).map(([k, v]) => `${k} ${v}`).join(', ');
    products.push({
      id: `P${String(i + 1).padStart(5, '0')}`,
      name: `${noun} ${brand} ${model}${cor}`,
      brand,
      category: t.category,
      subcategory: t.subcategory,
      price,
      inStock: rnd() > 0.12,
      attributes,
      description: `${noun} ${brand} ${adj}, ideal para ${use}. Características: ${attrText}.`,
    });
  }
  return products;
}
