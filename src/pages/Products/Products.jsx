import { useCallback, useEffect, useState } from 'react';
import { DataTable } from '../../components/Tables';
import { Button } from '../../components/Buttons';
import { getInventory } from '../../services/inventory';
import { getWebsiteCatalog } from '../../services/websiteCatalog';
import '../../styles/shared.css';
import './Products.css';

export default function Products() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [stockWarning, setStockWarning] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    setStockWarning('');
    const [catalogResult, inventoryResult] = await Promise.allSettled([getWebsiteCatalog(), getInventory()]);
    if (catalogResult.status === 'rejected') {
      setProducts([]);
      setError('Unable to load the website catalog. Check the website connection and try again.');
    } else {
      const inventory = inventoryResult.status === 'fulfilled' ? inventoryResult.value.items : [];
      if (inventoryResult.status === 'rejected') setStockWarning('Inventory is unavailable; stock amounts cannot be shown.');
      const stockBySku = new Map(inventory.map((item) => [item.sku, item]));
      setProducts(catalogResult.value.map((product) => ({ ...product, stock: stockBySku.get(product.id) || null })));
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const columns = [
    { key: 'image', label: 'Image', render: (row) => row.image ? <img src={row.image} alt="" className="products__thumb" onError={(event) => { if (row.fallbackImage && event.currentTarget.src !== row.fallbackImage) event.currentTarget.src = row.fallbackImage; }} /> : '—' },
    { key: 'name', label: 'Product', render: (row) => <div className="products__name"><strong>{row.name}</strong><span>{row.description}</span></div> },
    { key: 'id', label: 'Product ID' },
    { key: 'category', label: 'Category' },
    { key: 'price', label: 'Website price', render: (row) => row.price == null ? '—' : `₹${row.price.toLocaleString('en-IN')}` },
    { key: 'stock', label: 'Stock', render: (row) => row.stock ? `${row.stock.remaining} ${row.id === 'ph-buffer-sachet-3' ? 'sachets' : 'units'}` : 'Not tracked' },
    { key: 'status', label: 'Website status' },
  ];

  return (
    <div className="page">
      <div className="page__header">
        <div className="page__header-text">
          <h2>Products</h2>
          <p>Products shown on the website, with stock from Inventory.</p>
        </div>
        <Button onClick={load} disabled={loading}>Refresh</Button>
      </div>
      {error && <div className="alert alert--error" role="alert">{error}</div>}
      {stockWarning && <div className="alert alert--info" role="status">{stockWarning}</div>}
      <section className="panel products__table">
        {loading ? <div className="products__empty">Loading website products…</div> :
          <DataTable columns={columns} data={products} emptyMessage={error ? 'Website products could not be loaded.' : 'No website products found.'} />}
      </section>
      <p className="products__note">Product details and prices come from the website listing. Manage stock in Inventory.</p>
    </div>
  );
}
