// Un lien inconnu, ou écrit pour une autre version de l'app, ramène au texte plutôt qu'à une page d'erreur en anglais.
import { Redirect } from 'expo-router';
export default function Inconnu() { return <Redirect href="/" />; }
