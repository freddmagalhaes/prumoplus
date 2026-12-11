// Celular e tablet: modelo e sistema do aparelho (sem o nome pessoal dado pelo dono).
import * as Device from 'expo-device';
import { Platform } from 'react-native';

import { nomeDoCelular } from './aparelho';

export function nomeDoAparelho(): string {
  return nomeDoCelular(Device.modelName, Device.osName, Device.osVersion);
}

export function plataforma(): 'ios' | 'android' | 'web' {
  return Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web';
}
