export interface Product {
  id: string;
  name: string;
  brand: string;
  category: string;
  subcategory?: string;
  price: number;
  inStock: boolean;
  attributes: Record<string, string | number>;
  description: string;
}
