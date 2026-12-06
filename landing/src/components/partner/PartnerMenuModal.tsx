import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Utensils,
  Pencil,
  Camera,
  QrCode,
  Plus,
  Trash2,
  Share2,
  CheckCircle2,
  X,
  CloudUpload,
  Check,
  Zap,
  Copy,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { partnerService, type PartnerActivity } from '../../services/partnerService';

export interface ActivityMenuItemInput {
  id: string;
  name: string;
  price: number;
  description?: string;
}

export interface ActivityMenuSectionInput {
  id: string;
  title: string;
  items: ActivityMenuItemInput[];
}

interface PartnerMenuModalProps {
  activity: PartnerActivity | null;
  onClose: () => void;
  onSaveMenu: (
    activityId: string,
    menuImageUrl?: string,
    menuUrl?: string,
    sections?: ActivityMenuSectionInput[]
  ) => Promise<void>;
}

export const PartnerMenuModal: React.FC<PartnerMenuModalProps> = ({
  activity,
  onClose,
  onSaveMenu,
}) => {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<'text' | 'photo' | 'qrcode'>('text');
  const [menuImageUrl, setMenuImageUrl] = useState<string>('');
  const [sections, setSections] = useState<ActivityMenuSectionInput[]>([]);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  // Champs de saisie pour ajouter un plat
  const [selectedSectionId, setSelectedSectionId] = useState<string>('');
  const [newItemName, setNewItemName] = useState('');
  const [newItemPrice, setNewItemPrice] = useState('');

  // Saisie pour nouvelle catégorie
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCategoryTitle, setNewCategoryTitle] = useState('');

  useEffect(() => {
    if (activity) {
      setMenuImageUrl(activity.menuImageUrl || '');

      if (activity.menu?.sections && activity.menu.sections.length > 0) {
        setSections(
          activity.menu.sections.map((sec) => ({
            id: sec.id || `sec-${Math.random()}`,
            title: sec.title,
            items: (sec.items || []).map((it) => ({
              id: it.id || `item-${Math.random()}`,
              name: it.name,
              price: it.price,
              description: it.description,
            })),
          }))
        );
        setSelectedSectionId(activity.menu.sections[0].id || '');
      } else {
        setSections([]);
        setSelectedSectionId('');
      }
    }
    setErrorMsg('');
  }, [activity]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!activity) return null;

  // Lien officiel Tfarhida pour le menu digital
  const tfarhidaMenuUrl = `${window.location.origin}/activites/${encodeURIComponent(activity._id)}#menu`;
  // QR code officiel haute résolution
  const qrCodeImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=500x500&data=${encodeURIComponent(
    tfarhidaMenuUrl
  )}&margin=15`;

  // Ajouter une nouvelle catégorie
  const handleAddCategory = () => {
    const title = newCategoryTitle.trim();
    if (!title) {
      setErrorMsg('Veuillez saisir le nom de la catégorie (ex: Boissons, Pâtes, Desserts).');
      return;
    }
    const newSec: ActivityMenuSectionInput = {
      id: `sec-${Date.now()}`,
      title,
      items: [],
    };
    setSections((prev) => [...prev, newSec]);
    setSelectedSectionId(newSec.id);
    setNewCategoryTitle('');
    setShowAddCategory(false);
    setErrorMsg('');
  };

  // Supprimer une catégorie
  const handleDeleteCategory = (secId: string) => {
    if (!window.confirm('Voulez-vous vraiment supprimer cette catégorie et ses plats ?')) return;
    setSections((prev) => {
      const next = prev.filter((s) => s.id !== secId);
      if (selectedSectionId === secId && next.length > 0) {
        setSelectedSectionId(next[0].id);
      }
      return next;
    });
  };

  // Ajouter un plat dans la catégorie sélectionnée
  const handleAddItem = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const name = newItemName.trim();
    const priceNum = parseFloat(newItemPrice.replace(',', '.'));

    if (!name) {
      setErrorMsg('Veuillez entrer le nom du plat ou de la boisson.');
      return;
    }
    if (isNaN(priceNum) || priceNum <= 0) {
      setErrorMsg('Veuillez entrer un prix valide en DT (ex: 7.5).');
      return;
    }

    const newItem: ActivityMenuItemInput = {
      id: `item-${Date.now()}`,
      name,
      price: priceNum,
    };

    setSections((prev) =>
      prev.map((sec) => {
        if (sec.id === selectedSectionId) {
          return {
            ...sec,
            items: [...sec.items, newItem],
          };
        }
        return sec;
      })
    );

    setNewItemName('');
    setNewItemPrice('');
    setErrorMsg('');
  };

  // Supprimer un plat
  const handleDeleteItem = (secId: string, itemId: string) => {
    setSections((prev) =>
      prev.map((sec) => {
        if (sec.id === secId) {
          return {
            ...sec,
            items: sec.items.filter((i) => i.id !== itemId),
          };
        }
        return sec;
      })
    );
  };

  // Upload photo de la carte
  const handlePickImage = async (file?: File) => {
    if (!file) return;
    setUploadingImage(true);
    setErrorMsg('');
    try {
      const url = await partnerService.uploadImage(file, {
        invalidType: t('partnerDashboard.invalidImageType'),
        tooLarge: t('partnerDashboard.imageTooLarge'),
        readFailed: t('partnerDashboard.imageReadFailed'),
        invalidImage: t('partnerDashboard.invalidImage'),
      });
      setMenuImageUrl(url);
    } catch (err: any) {
      setErrorMsg(err.message || "Impossible de charger l'image du menu.");
    } finally {
      setUploadingImage(false);
    }
  };

  // Enregistrer le menu
  const handleSave = async () => {
    setSaving(true);
    setErrorMsg('');
    try {
      await onSaveMenu(activity._id, menuImageUrl.trim() || undefined, tfarhidaMenuUrl, sections);
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || "Impossible d'enregistrer le menu.");
    } finally {
      setSaving(false);
    }
  };

  // Partager / Copier le lien
  const handleShareMenu = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Menu de ${activity.name}`,
          text: `Consultez la carte & menu de ${activity.name} sur Tfarhida :`,
          url: tfarhidaMenuUrl,
        });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    await navigator.clipboard.writeText(tfarhidaMenuUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const currentSection = sections.find((s) => s.id === selectedSectionId) || sections[0];

  return createPortal(
    <div className="app-modal-overlay" onClick={onClose}>
      <div
        className="partner-menu-dialog app-modal-card modal-no-scrollbar"
        role="dialog"
        aria-modal="true"
        aria-labelledby="partner-menu-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-sheet-handle" aria-hidden="true" />

        {/* ── En-tête ── */}
        <div className="partner-menu-header">
          <div className="partner-menu-header-left">
            <div className="partner-menu-header-icon">
              <Utensils size={22} color="#4F46E5" />
            </div>
            <div className="partner-menu-header-info">
              <h2 id="partner-menu-title" className="partner-menu-header-title">
                Gestion du Menu Digital
              </h2>
              <p className="partner-menu-header-subtitle">
                {activity.name} · {activity.city}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="partner-menu-close-btn"
            aria-label={t('partnerDashboard.close')}
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        {/* ── Sélecteur des 3 Onglets : 1. Écrire Plats | 2. Photo Carte | 3. QR Code ── */}
        <div className="partner-menu-tab-selector" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'text'}
            className={`partner-menu-tab-btn ${activeTab === 'text' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('text')}
          >
            <Pencil size={15} />
            <span>Écrire Plats</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'photo'}
            className={`partner-menu-tab-btn ${activeTab === 'photo' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('photo')}
          >
            <Camera size={15} />
            <span>Photo Carte</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'qrcode'}
            className={`partner-menu-tab-btn ${activeTab === 'qrcode' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('qrcode')}
          >
            <QrCode size={15} />
            <span>QR Code</span>
          </button>
        </div>

        {errorMsg && (
          <p className="partner-form-error" role="alert" style={{ margin: '0 0 12px' }}>
            {errorMsg}
          </p>
        )}

        {/* ── ONGLET 1 : ÉCRIRE LES PLATS ── */}
        {activeTab === 'text' && (
          <div className="partner-menu-tab-content">
            {/* Barre des Catégories */}
            <div className="partner-menu-categories-head">
              <span className="partner-menu-section-label">Catégories du menu :</span>
              <button
                type="button"
                className="partner-menu-add-cat-btn"
                onClick={() => setShowAddCategory(!showAddCategory)}
              >
                <Plus size={15} />
                <span>+ Catégorie</span>
              </button>
            </div>

            {/* Input d'ajout rapide de catégorie */}
            {showAddCategory && (
              <div className="partner-menu-inline-cat-row">
                <input
                  type="text"
                  placeholder="Ex: Pizzas, Desserts, Entrées..."
                  value={newCategoryTitle}
                  onChange={(e) => setNewCategoryTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCategory();
                    }
                  }}
                  autoFocus
                />
                <button type="button" className="partner-menu-confirm-btn" onClick={handleAddCategory}>
                  Ajouter
                </button>
              </div>
            )}

            {/* Capsules de catégories */}
            {sections.length > 0 && (
              <div className="partner-menu-capsules-strip no-scrollbar">
                {sections.map((sec) => {
                  const isSelected = sec.id === (currentSection?.id || selectedSectionId);
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      className={`partner-menu-capsule ${isSelected ? 'is-selected' : ''}`}
                      onClick={() => setSelectedSectionId(sec.id)}
                    >
                      <span>
                        {sec.title} ({sec.items.length})
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Tableau 2 Colonnes des Plats */}
            {currentSection ? (
              <div className="partner-menu-table-card">
                <div className="partner-menu-table-head">
                  <span className="partner-menu-col-name">
                    Plat / Boisson ({currentSection.title})
                  </span>
                  <span className="partner-menu-col-price">Prix (DT)</span>
                  <span className="partner-menu-col-action" />
                </div>

                <div className="partner-menu-table-body no-scrollbar">
                  {currentSection.items.length === 0 ? (
                    <div className="partner-menu-empty-items">
                      <p>Aucun article dans cette catégorie. Ajoutez votre premier article ci-dessous :</p>
                    </div>
                  ) : (
                    currentSection.items.map((item) => (
                      <div key={item.id} className="partner-menu-item-row">
                        <span className="partner-menu-item-name">{item.name}</span>
                        <span className="partner-menu-item-price">{Number(item.price).toFixed(1)} DT</span>
                        <button
                          type="button"
                          className="partner-menu-delete-item-btn"
                          onClick={() => handleDeleteItem(currentSection.id, item.id)}
                          title="Supprimer cet article"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))
                  )}
                </div>

                {/* Formulaire d'ajout rapide (Nom + Prix) */}
                <form className="partner-menu-add-item-form" onSubmit={handleAddItem}>
                  <input
                    type="text"
                    className="partner-menu-input-name"
                    placeholder="Nom du plat / formule"
                    value={newItemName}
                    onChange={(e) => setNewItemName(e.target.value)}
                  />
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    className="partner-menu-input-price"
                    placeholder="Prix"
                    value={newItemPrice}
                    onChange={(e) => setNewItemPrice(e.target.value)}
                  />
                  <button type="submit" className="partner-menu-add-item-btn" title="Ajouter l'article">
                    <Plus size={18} />
                  </button>
                </form>
              </div>
            ) : (
              <div className="partner-menu-empty-box">
                <Utensils size={36} color="#4F46E5" />
                <h4>Votre menu est vide</h4>
                <p>
                  Cliquez sur &quot;+ Catégorie&quot; ci-dessus pour créer votre première rubrique (ex: Plats, Boissons, Formules, Tarifs).
                </p>
                <button
                  type="button"
                  className="partner-menu-cta-btn"
                  onClick={() => setShowAddCategory(true)}
                >
                  <Plus size={16} />
                  <span>Créer ma première catégorie</span>
                </button>
              </div>
            )}

            {/* Supprimer la catégorie entière */}
            {currentSection && sections.length > 1 && (
              <button
                type="button"
                className="partner-menu-delete-sec-btn"
                onClick={() => handleDeleteCategory(currentSection.id)}
              >
                <Trash2 size={13} />
                <span>Supprimer la catégorie &quot;{currentSection.title}&quot;</span>
              </button>
            )}
          </div>
        )}

        {/* ── ONGLET 2 : PHOTO CARTE ── */}
        {activeTab === 'photo' && (
          <div className="partner-menu-tab-content">
            {menuImageUrl ? (
              <div className="partner-menu-photo-preview-box">
                <img src={menuImageUrl} alt="Carte du menu" />
                <button
                  type="button"
                  className="partner-menu-photo-delete-btn"
                  onClick={() => setMenuImageUrl('')}
                >
                  <Trash2 size={14} />
                  <span>Supprimer</span>
                </button>
              </div>
            ) : (
              <div className="partner-menu-empty-photo-box">
                <Camera size={44} color="#4F46E5" />
                <h4>Aucune photo de carte</h4>
                <p>Prenez en photo votre carte papier ou ardoise pour l’afficher aux clients.</p>
              </div>
            )}

            <label className="partner-menu-upload-btn-lg">
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={uploadingImage}
                style={{ display: 'none' }}
                onChange={(e) => {
                  void handlePickImage(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <CloudUpload size={18} />
              <span>
                {uploadingImage
                  ? 'Chargement...'
                  : menuImageUrl
                  ? 'Remplacer la photo du menu'
                  : 'Prendre / Choisir la photo du menu'}
              </span>
            </label>
          </div>
        )}

        {/* ── ONGLET 3 : CHEVALET QR CODE OFFICIEL TFARHIDA ── */}
        {activeTab === 'qrcode' && (
          <div className="partner-menu-tab-content">
            <div className="partner-menu-qr-stand">
              <div className="partner-menu-qr-header">
                <div className="partner-menu-qr-badge">
                  <Zap size={12} fill="#FFFFFF" color="#FFFFFF" />
                  <span>Tfarhida</span>
                </div>
                <h3 className="partner-menu-qr-title">Scannez pour voir la carte</h3>
                <p className="partner-menu-qr-subtitle">{activity.name}</p>
              </div>

              <div className="partner-menu-qr-img-wrapper">
                <img
                  src={qrCodeImageUrl}
                  alt={`QR Code Menu ${activity.name}`}
                  className="partner-menu-qr-img"
                  loading="eager"
                />
              </div>

              <p className="partner-menu-qr-footnote">Menu digitalisé en direct sur tfarhida.tn</p>
            </div>

            <button type="button" className="partner-menu-share-btn" onClick={handleShareMenu}>
              {copiedLink ? <Check size={18} /> : <Share2 size={18} />}
              <span>{copiedLink ? 'Lien copié dans le presse-papier !' : 'Partager / Copier le lien du Menu'}</span>
            </button>

            <p className="partner-menu-qr-hint">
              Imprimez ce chevalet pour le poser sur vos tables. Vos clients scannent et découvrent tous vos plats écrits et photos !
            </p>
          </div>
        )}

        {/* ── Barre d'Enregistrement Inférieure ── */}
        <div className="partner-menu-bottom-bar">
          <button
            type="button"
            className="partner-primary-button partner-menu-save-btn"
            disabled={saving}
            onClick={handleSave}
          >
            <CheckCircle2 size={18} />
            <span>{saving ? 'Enregistrement...' : 'Enregistrer le Menu'}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
