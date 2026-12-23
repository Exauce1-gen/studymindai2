import { useState } from 'react';
import { Emoji } from './Emoji'

interface FileUploadProps {
  onTextExtracted: (text: string) => void;
  acceptedTypes?: string;
  maxSizeMB?: number;
}

// Détecte si le texte extrait est en réalité corrompu (données binaires mal
// interprétées, échec d'extraction) plutôt qu'un vrai texte lisible.
function isTextGarbage(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed.length === 0) return true;

  // Caractères "normaux" attendus dans un texte français lisible
  const goodCharsRegex = /[a-zA-ZÀ-ÖØ-öø-ÿ0-9\s.,;:!?'"()\-%€]/g;
  const goodCount = (trimmed.match(goodCharsRegex) || []).length;
  const ratio = goodCount / trimmed.length;

  // Si moins de 80% des caractères sont "normaux", c'est probablement corrompu
  return ratio < 0.8;
}

export default function FileUpload({ 
  onTextExtracted, 
  acceptedTypes = '.pdf,application/pdf',
  maxSizeMB = 10 
}: FileUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [fileName, setFileName] = useState('');
  const [extractedPreview, setExtractedPreview] = useState('');

  const extractTextFromPDF = async (file: File): Promise<string> => {
    try {
      // Utiliser PDF.js pour extraire le texte
      const pdfjsLib = (window as any).pdfjsLib;
      
      if (!pdfjsLib) {
        throw new Error('PDF.js non chargé');
      }

      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      
      let fullText = '';
      
      // Parcourir toutes les pages
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        const pageText = textContent.items
          .map((item: any) => item.str)
          .join(' ');
        fullText += pageText + '\n\n';
      }
      
      return fullText.trim();
    } catch (error) {
      console.error('Erreur extraction PDF:', error);
      throw new Error('Impossible d\'extraire le texte du PDF');
    }
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setError('');
    setFileName(file.name);
    setExtractedPreview('');

    // Vérifier la taille
    const fileSizeMB = file.size / (1024 * 1024);
    if (fileSizeMB > maxSizeMB) {
      setError(`Le fichier est trop volumineux (max ${maxSizeMB}MB)`);
      return;
    }

    setUploading(true);

    try {
      let extractedText = '';

      // Seuls les PDF sont acceptés pour le moment
      const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
      if (!isPdf) {
        throw new Error('Seuls les fichiers PDF sont acceptés pour le moment. Tu peux aussi coller ton cours dans la zone de texte.');
      }
      extractedText = await extractTextFromPDF(file);

      console.log(`[FileUpload] Texte extrait (${extractedText.length} caractères):`, extractedText.slice(0, 300));

      // Un texte trop court est probablement un PDF vide ou scanné
      if (!extractedText || extractedText.trim().length < 40) {
        throw new Error(
          extractedText.trim().length > 0
            ? 'Ce PDF contient très peu de texte. Utilise un PDF avec du texte sélectionnable, ou colle ton cours dans la zone de texte.'
            : 'Aucun texte détecté. Ce PDF est peut-être un scan ou des photos : utilise un PDF avec du texte sélectionnable, ou colle ton cours dans la zone de texte.'
        );
      }

      // Détection de texte corrompu (données binaires mal interprétées,
      // polices ou encodages particuliers)
      if (isTextGarbage(extractedText)) {
        throw new Error(
          'Le texte de ce PDF semble illisible (police ou encodage particulier). Colle ton cours dans la zone de texte à la place.'
        );
      }

      setExtractedPreview(extractedText.slice(0, 200));
      onTextExtracted(extractedText);
      setUploading(false);
    } catch (err: any) {
      setError(err.message || 'Erreur lors du traitement du fichier');
      setUploading(false);
    }
  };

  return (
    <div style={{
      marginBottom: 20,
      padding: 20,
      background: 'var(--sm-inner)',
      border: '2px dashed var(--sm-border)',
      borderRadius: 12,
      textAlign: 'center'
    }}>
      <input
        type="file"
        accept={acceptedTypes}
        onChange={handleFileUpload}
        disabled={uploading}
        style={{ display: 'none' }}
        id="file-upload"
      />
      
      <label
        htmlFor="file-upload"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 12,
          padding: '14px 28px',
          background: uploading ? 'var(--sm-disabled)' : 'linear-gradient(135deg, #0B8F63, #0D9488)',
          border: 'none',
          borderRadius: 12,
          color: '#fff',
          fontSize: 15,
          fontWeight: 700,
          cursor: uploading ? 'not-allowed' : 'pointer',
          transition: 'all 0.2s'
        }}
      >
        {uploading ? (
          <>
            <span style={{ animation: 'spin 1s linear infinite' }}><Emoji e="⏳" /></span>
            Traitement...
          </>
        ) : (
          <>
            <Emoji e="📎" /> Importer un PDF
          </>
        )}
      </label>

      {fileName && !error && (
        <div style={{
          marginTop: 12,
          fontSize: 13,
          color: 'var(--sm-accent)',
          fontWeight: 600
        }}>
          <Emoji e="✅" /> {fileName}
        </div>
      )}

      {extractedPreview && !error && (
        <div style={{
          marginTop: 10,
          padding: 12,
          background: 'var(--sm-card)',
          border: '1px solid var(--sm-border)',
          borderRadius: 8,
          textAlign: 'left',
          fontSize: 12,
          color: 'var(--sm-text-2)',
          maxHeight: 100,
          overflow: 'auto'
        }}>
          <strong style={{ color: 'var(--sm-accent)' }}>Aperçu du texte capturé :</strong>
          <br />
          {extractedPreview}...
        </div>
      )}

      {error && (
        <div style={{
          marginTop: 12,
          padding: 12,
          background: 'rgba(255,107,107,0.1)',
          border: '1px solid var(--sm-danger)',
          borderRadius: 8,
          color: 'var(--sm-danger)',
          fontSize: 13
        }}>
          <Emoji e="❌" /> {error}
        </div>
      )}

      <p style={{
        marginTop: 12,
        fontSize: 12,
        color: 'var(--sm-text-2)'
      }}>
        PDF accepté • Max {maxSizeMB}MB
      </p>

      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
