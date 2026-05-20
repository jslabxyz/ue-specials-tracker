export type Store = {
  store_uuid: string;
  name: string;
  brand: string;
  consumer_url: string;
  url_source: string;
  store_group: string;
  address: string;
  city: string;
  postal_code: string;
  manager_home: string;
  manager_offers: string;
  external_id: string;
  created_at: string;
  updated_at: string;
};

export type Promo = {
  item_name: string;
  discount_percent: number;
  price_text: string | null;
  section: string | null;
};

export type ScrapeRun = {
  id: number;
  store_uuid: string;
  scraped_at: string;
  status: "success" | "error";
  promo_count: number;
  error_message: string | null;
  raw_path: string | null;
};

export type StoreWithLatest = Store & {
  latest_scrape_at: string | null;
  latest_promo_count: number | null;
  latest_status: string | null;
};

export type StoreDetail = Store & {
  scrapes: ScrapeRun[];
  latest_promos: Promo[];
};
