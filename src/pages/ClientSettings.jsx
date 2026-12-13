import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { User, Phone, Edit, Scale, Save, CheckCircle, AlertCircle } from 'lucide-react';
import api, { progressService } from '../services/api';
import { useTranslation } from 'react-i18next';

const ClientSettings = () => {
  const { user, checkAuth } = useAuth();
  const { t } = useTranslation();
  
  // Profile Form State
  const [profile, setProfile] = useState({
    first_name: '',
    last_name: '',
    phone: '',
    age: '',
    gender: '',
    height: ''
  });
  
  // Weight Log State
  const [weightLogs, setWeightLogs] = useState([]);
  const [weightInput, setWeightInput] = useState({
    weight: '',
    body_fat_percentage: '',
    muscles_percentage: '',
    water_percentage: '',
    notes: ''
  });

  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState(null);

  const fetchProfileAndWeights = async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      // 1. Fetch Client Profile Details
      const profileRes = await progressService.getClientProfile(user.id);
      if (profileRes.data && profileRes.data.success && profileRes.data.data) {
        const u = profileRes.data.data;
        setProfile({
          first_name: u.first_name || '',
          last_name: u.last_name || '',
          phone: u.phone || '',
          age: u.age || '',
          gender: u.gender || '',
          height: u.height || ''
        });
      }

      // 2. Fetch Weight History
      const weightRes = await progressService.getWeightHistory(user.id);
      if (weightRes.data && weightRes.data.success) {
        setWeightLogs(weightRes.data.data || []);
      }
    } catch (err) {
      console.error('Failed to load settings data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfileAndWeights();
  }, [user]);

  const showStatus = (text, type = 'success') => {
    setMsg({ text, type });
    setTimeout(() => setMsg(null), 4000);
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    if (!user?.id) return;
    setLoading(true);
    try {
      const res = await progressService.updateClientProfile(user.id, profile);
      if (res.data && res.data.success) {
        showStatus(t('settings.profileSaveSuccess'), 'success');
        checkAuth(); // update root auth state
      }
    } catch (err) {
      showStatus(err.response?.data?.message || 'Failed to update profile.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleWeightSubmit = async (e) => {
    e.preventDefault();
    if (!user?.id) return;
    if (!weightInput.weight) {
      showStatus('Weight value is required.', 'error');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        client_id: user.id,
        weight: parseFloat(weightInput.weight),
        body_fat_percentage: parseFloat(weightInput.body_fat_percentage) || null,
        muscles_percentage: parseFloat(weightInput.muscles_percentage) || null,
        water_percentage: parseFloat(weightInput.water_percentage) || null,
        notes: weightInput.notes || null
      };

      const res = await progressService.logWeight(payload);
      if (res.data && res.data.success) {
        showStatus(t('settings.weightLogSuccess'), 'success');
        setWeightInput({
          weight: '',
          body_fat_percentage: '',
          muscles_percentage: '',
          water_percentage: '',
          notes: ''
        });
        fetchProfileAndWeights(); // reload logs
      }
    } catch (err) {
      showStatus(err.response?.data?.message || 'Failed to add weight entry.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="settings-page padding-section">
      <div className="container">
        
        <h1 style={{ marginBottom: '2.5rem' }}>{t('settings.accountSettings')}</h1>

        {msg && (
          <div className={`message-banner ${msg.type}`}>
            {msg.type === 'success' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
            <span>{msg.text}</span>
          </div>
        )}

        <div className="settings-grid">
          {/* Profile Editor Card */}
          <div className="card settings-card">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <User size={22} style={{ color: 'var(--accent-blue-light)' }} /> {t('settings.personalProfile')}
            </h3>
            <div className="line-accent" style={{ margin: '1rem 0' }}></div>
            
            <form onSubmit={handleProfileSubmit}>
              <div className="form-row">
                <div className="form-group">
                  <label>{t('auth.firstName')}</label>
                  <input 
                    type="text" 
                    className="form-input"
                    value={profile.first_name}
                    onChange={(e) => setProfile({ ...profile, first_name: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>{t('auth.lastName')}</label>
                  <input 
                    type="text" 
                    className="form-input"
                    value={profile.last_name}
                    onChange={(e) => setProfile({ ...profile, last_name: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>{t('auth.phone')}</label>
                  <input 
                    type="text" 
                    className="form-input"
                    value={profile.phone}
                    onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>{t('settings.ageYears')}</label>
                  <input 
                    type="number" 
                    className="form-input"
                    value={profile.age}
                    onChange={(e) => setProfile({ ...profile, age: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>{t('settings.heightCm')}</label>
                  <input 
                    type="number" 
                    className="form-input"
                    value={profile.height}
                    onChange={(e) => setProfile({ ...profile, height: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>{t('auth.gender')}</label>
                  <select 
                    className="form-input"
                    value={profile.gender}
                    onChange={(e) => setProfile({ ...profile, gender: e.target.value })}
                  >
                    <option value="">{t('auth.selectGender')}</option>
                    <option value="male">{t('auth.male')}</option>
                    <option value="female">{t('auth.female')}</option>
                    <option value="other">{t('auth.other')}</option>
                  </select>
                </div>
              </div>

              <button type="submit" className="btn btn-primary" style={{ marginTop: '1rem' }} disabled={loading}>
                <Save size={16} /> {t('settings.saveProfile')}
              </button>
            </form>
          </div>

          {/* Weight Tracker Logger Card */}
          <div className="card settings-card">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Scale size={22} style={{ color: 'var(--accent-blue-light)' }} /> {t('settings.trackWeight')}
            </h3>
            <div className="line-accent" style={{ margin: '1rem 0' }}></div>

            <form onSubmit={handleWeightSubmit} style={{ marginBottom: '2rem' }}>
              <div className="form-row">
                <div className="form-group">
                  <label>{t('settings.weightKg')}</label>
                  <input 
                    type="number" 
                    step="0.1" 
                    className="form-input"
                    required
                    placeholder="e.g. 78.5"
                    value={weightInput.weight}
                    onChange={(e) => setWeightInput({ ...weightInput, weight: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>{t('settings.bodyFatPercent')}</label>
                  <input 
                    type="number" 
                    step="0.1" 
                    className="form-input"
                    placeholder="e.g. 15.2"
                    value={weightInput.body_fat_percentage}
                    onChange={(e) => setWeightInput({ ...weightInput, body_fat_percentage: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>{t('settings.muscleMassPercent')}</label>
                  <input 
                    type="number" 
                    step="0.1" 
                    className="form-input"
                    placeholder="e.g. 42.1"
                    value={weightInput.muscles_percentage}
                    onChange={(e) => setWeightInput({ ...weightInput, muscles_percentage: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>{t('settings.bodyWaterPercent')}</label>
                  <input 
                    type="number" 
                    step="0.1" 
                    className="form-input"
                    placeholder="e.g. 58.5"
                    value={weightInput.water_percentage}
                    onChange={(e) => setWeightInput({ ...weightInput, water_percentage: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-group">
                <label>{t('settings.notes')}</label>
                <input 
                  type="text" 
                  className="form-input"
                  placeholder={t('settings.notesPlaceholder')}
                  value={weightInput.notes}
                  onChange={(e) => setWeightInput({ ...weightInput, notes: e.target.value })}
                />
              </div>

              <button type="submit" className="btn btn-secondary btn-full" disabled={loading}>
                {t('settings.logProgress')}
              </button>
            </form>

            {/* Logs List */}
            <div className="logs-history-container">
              <h4 style={{ fontSize: '1.1rem', marginBottom: '1rem' }}>{t('settings.historyLogs')}</h4>
              {weightLogs.length === 0 ? (
                <p style={{ fontStyle: 'italic', fontSize: '0.9rem', color: 'var(--text-muted)' }}>{t('settings.noLogsYet')}</p>
              ) : (
                <div className="logs-list-table">
                  <div className="log-row header">
                    <span>{t('settings.tableDate')}</span>
                    <span>{t('settings.tableWeight')}</span>
                    <span>{t('settings.tableFat')}</span>
                    <span>{t('settings.tableMuscle')}</span>
                  </div>
                  {weightLogs.map((log) => (
                    <div className="log-row" key={log.id}>
                      <span>{new Date(log.recorded_at).toLocaleDateString()}</span>
                      <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{log.weight} kg</span>
                      <span>{log.body_fat_percentage ? `${log.body_fat_percentage}%` : '--'}</span>
                      <span>{log.muscles_percentage ? `${log.muscles_percentage}%` : '--'}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>
        </div>

      </div>

      <style>{`
        .settings-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 2.5rem;
          align-items: start;
        }

        @media (max-width: 900px) {
          .settings-grid {
            grid-template-columns: 1fr;
          }
        }

        .settings-card {
          padding: 2.5rem;
        }

        @media (max-width: 480px) {
          .settings-card {
            padding: 1.25rem 1rem;
          }
        }

        .line-accent {
          width: 80px;
          height: 3px;
          background-color: var(--accent-blue-light);
          border-radius: var(--radius-full);
        }

        /* History log table styles */
        .logs-history-container {
          border-top: 1px solid var(--border-light);
          padding-top: 1.5rem;
        }

        .logs-list-table {
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
          max-height: 250px;
          overflow-y: auto;
          padding-right: 0.5rem;
        }

        .log-row {
          display: grid;
          grid-template-columns: 1.5fr 1.2fr 1fr 1fr;
          padding: 0.6rem 0.8rem;
          background: var(--bg-primary);
          border-radius: var(--radius-sm);
          font-size: 0.85rem;
          color: var(--text-secondary);
          border: 1px solid var(--border-light);
        }

        @media (max-width: 480px) {
          .log-row {
            grid-template-columns: 1.5fr 1fr 1fr 1fr;
            font-size: 0.75rem;
            padding: 0.5rem;
            gap: 0.25rem;
          }
        }

        .log-row.header {
          font-weight: 700;
          color: var(--text-muted);
          background: rgba(255, 255, 255, 0.02);
          border: none;
        }
      `}</style>
    </section>
  );
};

export default ClientSettings;
