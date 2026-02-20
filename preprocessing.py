import pandas as pd
from pathlib import Path

data_dir = Path(__file__).resolve().parent / "data"
input_path = data_dir / "histo_cotation_2024.csv"
output_path = data_dir / "bvmt_stocks_reference.csv"

# Charger votre dataset
df = pd.read_csv(input_path, sep=';', encoding='latin-1', skipinitialspace=True)
df.columns = df.columns.str.strip()

# Normaliser les colonnes
df = df.rename(columns={
    'SEANCE': 'date',
    'GROUPE': 'sector_code',
    'CODE': 'isin',
    'VALEUR': 'name',
    'OUVERTURE': 'open',
    'CLOTURE': 'close',
    'PLUS_BAS': 'low',
    'PLUS_HAUT': 'high',
    'QUANTITE_NEGOCIEE': 'volume',
    'NB_TRANSACTION': 'trades',
    'CAPITAUX': 'capitaux',
})

# Supprimer les lignes avec capitaux = 0
df['capitaux'] = pd.to_numeric(df['capitaux'], errors='coerce')
df = df[df['capitaux'].fillna(0) != 0]

# Nettoyer les données
df['name'] = df['name'].str.strip()
df['isin'] = df['isin'].str.strip()

# Créer le dataset de référence (unique par ISIN)
stocks_ref = df.groupby('isin').agg({
    'name': 'first',
    'sector_code': 'first',
    'volume': 'sum',  # Volume total pour calculer liquidité
    'date': 'count'   # Nombre de jours cotés
}).reset_index()

# Créer un symbol simplifié à partir du nom
stocks_ref['symbol'] = stocks_ref['name'].apply(lambda x: 
    ''.join([word[0] for word in x.split()[:3]]).upper()
)

# Ajouter un ID séquentiel
stocks_ref['id'] = range(1, len(stocks_ref) + 1)

# Mapping manuel des secteurs (selon codes BVMT)
sector_mapping = {
    '1': 'Banques',
    '2': 'Assurances', 
    '3': 'Services Financiers',
    '11': 'Agroalimentaire & Boissons',
    '12': 'Santé',
    '13': 'Industries',
    '14': 'Matériaux de Construction',
    '15': 'Distribution',
    '16': 'Services aux Consommateurs',
    '17': 'Télécommunications',
    '18': 'Technologies',
    '21': 'Obligations',
    '22': 'SICAV'
}

stocks_ref['sector'] = stocks_ref['sector_code'].astype(str).map(sector_mapping)

# Déterminer si actif (a coté récemment)
stocks_ref['isActive'] = stocks_ref['date'] > 200  # Au moins 200 jours cotés

# Garder uniquement les valeurs actives
stocks_ref = stocks_ref[stocks_ref['isActive'] == True]

# Calculer market cap approximatif (nécessite prix et nombre d'actions)
# Pour l'instant, on peut utiliser le volume comme proxy de liquidité
stocks_ref['marketCap'] = None  # À compléter avec données réelles

# Créer versions FR et AR des noms
stocks_ref['nameFr'] = stocks_ref['name']  # Déjà en français
stocks_ref['nameAr'] = None  # À compléter manuellement

# Sélectionner et réorganiser les colonnes finales
final_df = stocks_ref[[
    'id', 
    'symbol', 
    'isin',
    'name', 
    'nameFr', 
    'nameAr', 
    'sector', 
    'sector_code',
    'marketCap', 
    'isActive'
]].copy()

# Exclure les obligations (secteur 21)
final_df = final_df[final_df['sector_code'] != '21']

# Sauvegarder
final_df.to_csv(output_path, index=False, encoding='utf-8-sig')
print(f"✅ Dataset créé avec {len(final_df)} valeurs")
print(final_df.head(10))