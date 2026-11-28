import { useState, useEffect } from 'react';
import { medicineAPI, stockAPI } from '../api';
import { useAuth } from '../context/AuthContext';
import { getT } from '../i18n/translations';

export default function StockPage() {
  const { language } = useAuth();
  const t = getT(language);

  const [stocks, setStocks] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showUpdate, setShowUpdate] = useState(null);
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('tablets');
  const [threshold, setThreshold] = useState('5');

  useEffect(() => { loadStocks(); }, []);

  const loadStocks = async () => {
    try {
      const [stockRes, medRes] = await Promise.all([
        stockAPI.list(),
        medicineAPI.list().catch(() => ({ data: [] })),
      ]);
      setStocks(stockRes.data);
      setMedicines(medRes.data);
    } catch (err) {
      console.error('Failed to load stocks', err);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    try {
      await stockAPI.set({
        medicineId: showUpdate,
        quantity: parseInt(quantity, 10),
        lowStockThreshold: parseInt(threshold, 10),
        unit,
      });
      setShowUpdate(null);
      loadStocks();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update stock');
    }
  };

  const stockedMedIds = new Set(stocks.map(s => s.medicineId));
  const unstockedMeds = medicines.filter(m => !stockedMedIds.has(m.id));

  if (loading) return <div className="empty-state"><p>Loading stock info...</p></div>;

  return (
    <div>
      <h1 className="page-title">{t.stock} 📦</h1>
      <p className="page-subtitle">Track your medicine inventory</p>

      {stocks.length === 0 && unstockedMeds.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">📦</div>
          <p className="empty-state-text">No medicines added yet</p>
        </div>
      ) : (
        <>
          {stocks.map(stock => (
            <div key={stock.id} className="card">
              <div className="flex-between">
                <div>
                  <div className="card-title">{stock.medicineName}</div>
                  <p style={{ fontSize: 20, fontWeight: 700, color: stock.isLowStock ? '#c62828' : '#2e7d32' }}>
                    {stock.currentQuantity} {stock.unit}
                  </p>
                  <p style={{ fontSize: 12, color: '#999' }}>Alert below: {stock.lowStockThreshold} {stock.unit}</p>
                </div>
                {stock.isLowStock && (
                  <span className="badge badge-danger">Low Stock ⚠️</span>
                )}
              </div>
              <button
                className="btn btn-outline btn-sm"
                style={{ marginTop: 8 }}
                onClick={() => {
                  setShowUpdate(stock.medicineId);
                  setQuantity(String(stock.currentQuantity));
                  setUnit(stock.unit);
                  setThreshold(String(stock.lowStockThreshold));
                }}
              >
                Update Stock
              </button>
            </div>
          ))}

          {unstockedMeds.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <h3 style={{ fontSize: 15, fontWeight: 600, color: '#666', marginBottom: 8 }}>
                Add Stock Tracking
              </h3>
              {unstockedMeds.map(med => (
                <div key={med.id} className="card">
                  <div className="flex-between">
                    <div>
                      <div className="card-title">{med.name}</div>
                      {med.dosage && <p style={{ fontSize: 13, color: '#666' }}>{med.dosage}</p>}
                    </div>
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        setShowUpdate(med.id);
                        setQuantity('30');
                        setUnit('tablets');
                        setThreshold('5');
                      }}
                    >
                      + Set Stock
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {showUpdate && (
        <div className="modal-overlay" onClick={() => setShowUpdate(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <h3 className="modal-title">Update Stock</h3>
            <form onSubmit={handleUpdate}>
              <div className="form-group">
                <label className="form-label">Current Quantity</label>
                <input className="form-input" type="number" min="0" value={quantity}
                  onChange={e => setQuantity(e.target.value)} required />
              </div>
              <div className="form-group">
                <label className="form-label">Unit</label>
                <select className="form-select" value={unit} onChange={e => setUnit(e.target.value)}>
                  <option value="tablets">Tablets</option>
                  <option value="capsules">Capsules</option>
                  <option value="ml">ml</option>
                  <option value="doses">Doses</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Low Stock Alert Threshold</label>
                <input className="form-input" type="number" min="1" value={threshold}
                  onChange={e => setThreshold(e.target.value)} required />
              </div>
              <div className="action-buttons">
                <button className="btn btn-outline" type="button" onClick={() => setShowUpdate(null)}>Cancel</button>
                <button className="btn btn-primary" type="submit">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
