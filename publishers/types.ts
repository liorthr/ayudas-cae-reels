export type Platform = "facebook" | "instagram" | "tiktok" | "youtube";
export const PLATFORMS: Platform[] = ["facebook", "instagram", "tiktok", "youtube"];

export interface PublishInput {
  videoPath: string;
  caption: string; // légende finale (texte + hashtags)
  /** Titre court (YouTube) : le hook de l'épisode. */
  title?: string;
  /** Hashtags bruts (YouTube : mots-clés). */
  tags?: string[];
  entryId: string;
  /** Reprise : identifiant distant d'une tentative précédente (ex. video_id Facebook). */
  previousRemoteId?: string;
  /** Publication programmée (secondes Unix). Absent = publication immédiate. */
  scheduleAt?: number;
  /** Appelé dès qu'un identifiant distant existe, pour l'enregistrer dans l'historique (idempotence). */
  onRemoteId?: (remoteId: string) => void;
}
export interface PublishResult { id: string; url: string }

export interface Publisher {
  name: Platform;
  /** Variables d'environnement obligatoires (secrets). */
  requiredEnv: string[];
  /** Si une tentative précédente a déjà publié ce contenu, renvoie le résultat (évite les doublons). */
  checkPrevious?: (remoteId: string) => Promise<PublishResult | null>;
  publish: (input: PublishInput) => Promise<PublishResult>;
}
