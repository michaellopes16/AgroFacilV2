import { Image as ImageIcon, Layers, MapPin, Navigation, RefreshCw, Save, Trash2 } from '@tamagui/lucide-icons-2';
import * as Crypto from 'expo-crypto';
import * as FileSystem from 'expo-file-system/legacy';
import * as Location from 'expo-location';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useRef, useState } from 'react';
import { Alert, Image, Platform, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { WebView } from 'react-native-webview';
import { Button, Card, Label, Select, Spinner, Text, XStack, YStack } from 'tamagui';

import { Crop, database, FarmMapping } from '@/model/database';
import { sincronizarBanco } from '@/model/sync';
import { Q } from '@nozbe/watermelondb';

interface Coordinate {
  latitude: number;
  longitude: number;
}

export default function FarmMappingScreen() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;
  const webViewRef = useRef<any>(null);

  const [userId, setUserId] = useState<string>('');
  const [cropsList, setCropsList] = useState<Crop[]>([]);
  const [mappingsList, setMappingsList] = useState<FarmMapping[]>([]);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loadingLocation, setLoadingLocation] = useState(true);
  
  // 🟢 Controle Visual de Carregamento Individual do Botão de GPS
  const [capturingIndex, setCapturingIndex] = useState<number | null>(null);
  
  const [points, setPoints] = useState<(Coordinate | null)>([null, null, null, null]);
  const [center, setCenter] = useState<Coordinate>({ latitude: -7.2341, longitude: -39.4144 });
  const [selectedCropId, setSelectedCropId] = useState<string>('');
  
  const [mapImageUri, setMapImageUri] = useState<string | null>(null);
  const [savingSnapshot, setSavingSnapshot] = useState(false);

  // 1. Carrega Usuário e Dados Reais
  useEffect(() => {
    async function loadData() {
      const id = Platform.OS === 'web' 
        ? localStorage.getItem('AGROFACIL_USER_ID') 
        : await SecureStore.getItemAsync('AGROFACIL_USER_ID');
      const finalUserId = id || 'd8e7a334-3d7b-497d-b941-6c2e4c2ed3e8';
      setUserId(finalUserId);

      const subCrops = database.get<Crop>('crops').query(Q.where('user_id', finalUserId)).observe().subscribe(crops => {
        setCropsList(crops);
        if (crops.length > 0 && !selectedCropId) setSelectedCropId(crops[0].id);
      });

      const subMaps = database.get<FarmMapping>('farm_mappings').query(Q.where('user_id', finalUserId)).observe().subscribe(setMappingsList);

      return () => {
        subCrops.unsubscribe();
        subMaps.unsubscribe();
      };
    }
    loadData();
  }, []);

  // 2. Rastreador GPS Nativo e Web (Apenas para o mapa)
  useEffect(() => {
    let locationSubscription: any = null;
    let watchId: number | null = null;

    async function startLocationTracking() {
      try {
        if (Platform.OS === 'web') {
          if (typeof navigator !== 'undefined' && navigator.geolocation) {
            watchId = navigator.geolocation.watchPosition(
              (position) => {
                const coords = { latitude: position.coords.latitude, longitude: position.coords.longitude };
                if (loadingLocation) {
                  setCenter(coords);
                  setLoadingLocation(false);
                }
                const jsonCoords = JSON.stringify([coords.latitude, coords.longitude]);
                webViewRef.current?.injectJavaScript(`if(window.updateFarmerPosition) { window.updateFarmerPosition(${jsonCoords}); }`);
              },
              () => {
                setErrorMsg('Ative o GPS do seu navegador.');
                setLoadingLocation(false);
              },
              { enableHighAccuracy: true, maximumAge: 1000 }
            );
          }
        } else {
          const { status } = await Location.requestForegroundPermissionsAsync();
          if (status !== 'granted') {
            setErrorMsg('Permissão de acesso ao GPS foi negada.');
            setLoadingLocation(false);
            return;
          }
          locationSubscription = await Location.watchPositionAsync(
            { accuracy: Location.Accuracy.Highest, timeInterval: 1500, distanceInterval: 0.5 },
            (location) => {
              const coords = { latitude: location.coords.latitude, longitude: location.coords.longitude };
              if (loadingLocation) {
                setCenter(coords);
                setLoadingLocation(false);
              }
              const jsonCoords = JSON.stringify([coords.latitude, coords.longitude]);
              webViewRef.current?.injectJavaScript(`if(window.updateFarmerPosition) { window.updateFarmerPosition(${jsonCoords}); }`);
            }
          );
        }
      } catch (e) {
        setErrorMsg('Erro ao ler sinal de localização.');
        setLoadingLocation(false);
      }
    }
    startLocationTracking();
    return () => {
      if (locationSubscription) locationSubscription.remove();
      if (watchId !== null) navigator.geolocation.clearWatch(watchId);
    };
  }, [loadingLocation]);

  // 🟢 3. CAPTURA DOS VÉRTICES COM SPINNER DE CARREGAMENTO
  const handleCapturePoint = async (index: number) => {
    try {
      setCapturingIndex(index); // Inicia o Spinner

      if (Platform.OS === 'web') {
        if (navigator.geolocation) {
          navigator.geolocation.getCurrentPosition(
            (position) => {
              const updatedPoints = [...points];
              updatedPoints[index] = { latitude: position.coords.latitude, longitude: position.coords.longitude };
              setPoints(updatedPoints);
              setCapturingIndex(null); // Para o Spinner
            },
            () => {
              alert('Sinal de GPS instável. Não foi possível capturar a coordenada.');
              setCapturingIndex(null); // Para o Spinner
            },
            { enableHighAccuracy: true, timeout: 10000 } // Timeout de 10s para não girar pra sempre
          );
        } else {
          setCapturingIndex(null);
        }
      } else {
        const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        const updatedPoints = [...points];
        updatedPoints[index] = { latitude: location.coords.latitude, longitude: location.coords.longitude };
        setPoints(updatedPoints);
        setCapturingIndex(null); // Para o Spinner
      }
    } catch (error) {
      alert('Sinal de GPS instável. Tente em campo aberto.');
      setCapturingIndex(null); // Para o Spinner
    }
  };

  const saveImageToDevice = async (base64Data: string) => {
    try {
      let finalUri = base64Data;
      
      if (Platform.OS !== 'web') {
        const filename = `mapa_${Date.now()}.png`;
        const directory = FileSystem.cacheDirectory || `${FileSystem.bundleDirectory}cache/`;
        finalUri = `${directory}${filename}`;
        const cleanBase64 = base64Data.replace(/^data:image\/png;base64,/, "");
        await FileSystem.writeAsStringAsync(finalUri, cleanBase64, { encoding: "base64" });
      }

      setMapImageUri(finalUri);

      await database.write(async () => {
        await database.get<FarmMapping>('farm_mappings').create((mapping) => {
          mapping._raw.id = Crypto.randomUUID();
          mapping.userId = userId;
          mapping.cropId = selectedCropId;
          mapping.localImageUri = finalUri;
          
          if (validPoints.length === 4) {
            mapping.p1Lat = validPoints[0].latitude; mapping.p1Lon = validPoints[0].longitude;
            mapping.p2Lat = validPoints[1].latitude; mapping.p2Lon = validPoints[1].longitude;
            mapping.p3Lat = validPoints[2].latitude; mapping.p3Lon = validPoints[2].longitude;
            mapping.p4Lat = validPoints[3].latitude; mapping.p4Lon = validPoints[3].longitude;
          }
          
          mapping._raw.created_at = Date.now();
          mapping._raw.updated_at = Date.now();
        });
      });

      alert(`Sucesso! Polígono salvo e vinculado à roça.`);
      sincronizarBanco(userId).catch(console.error);

    } catch (error) {
      console.error(error);
      alert("Erro ao gravar dados no banco.");
    } finally {
      setSavingSnapshot(false);
    }
  };

  const handleSaveRegion = () => {
    if (!isMappingComplete || !selectedCropId) {
      alert("Complete os 4 vértices e selecione uma roça.");
      return;
    }
    setSavingSnapshot(true);
    if (Platform.OS === 'web') {
      const iframe = document.querySelector('iframe');
      iframe?.contentWindow?.postMessage('TRIGGER_SNAPSHOT', '*');
      const handleWebMessage = (event: MessageEvent) => {
        try {
          const message = JSON.parse(event.data);
          if (message.type === 'SNAPSHOT') {
            saveImageToDevice(message.data);
            window.removeEventListener('message', handleWebMessage);
          }
        } catch (e) {}
      };
      window.addEventListener('message', handleWebMessage);
    } else {
      webViewRef.current?.injectJavaScript(`window.postMessage('TRIGGER_SNAPSHOT', '*');`);
    }
  };

  const handleDeleteMapping = async (item: FarmMapping) => {
    const executarDelecao = async () => {
      try {
        await database.write(async () => { await item.markAsDeleted(); });
        sincronizarBanco(userId).catch(console.error);
      } catch (error) {
        console.error('Erro ao excluir:', error);
      }
    };
    if (Platform.OS === 'web') {
      if (window.confirm(`Deseja apagar este polígono?`)) executarDelecao();
    } else {
      Alert.alert('Apagar Mapeamento', 'Deseja remover este mapa?', [{ text: 'Cancelar', style: 'cancel' }, { text: 'Excluir', style: 'destructive', onPress: executarDelecao }]);
    }
  };

  const handleMessage = (event: any) => {
    try {
      const message = JSON.parse(event.nativeEvent.data);
      if (message.type === 'SNAPSHOT') saveImageToDevice(message.data);
    } catch (e) {
      setSavingSnapshot(false);
    }
  };

  const handleResetPoints = () => {
    setPoints([null, null, null, null]);
    setMapImageUri(null);
  };

  const validPoints = points.filter((p): p is Coordinate => p !== null);
  const isMappingComplete = validPoints.length === 4;

  const getCropTitle = (cropId: string) => {
    const crop = cropsList.find(c => c.id === cropId);
    return crop ? crop.title : 'Roça Desconhecida';
  };

  const generateLeafletHTML = () => {
    const polygonPointsJSON = JSON.stringify(validPoints.map(p => [p.latitude, p.longitude]));
    const centerJSON = JSON.stringify([center.latitude, center.longitude]);

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
        <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
        <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
        <script src="https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"></script>
        <style>
          html, body, #map { height: 100%; margin: 0; padding: 0; background-color: #F3EBDE; }
          .farmer-icon { background: #3F4E39; border: 2px solid white; border-radius: 50%; color: white; text-align: center; line-height: 20px; font-weight: bold; font-size: 11px; }
        </style>
      </head>
      <body>
        <div id="map"></div>
        <script>
          var map = L.map('map', { preferCanvas: true, zoomControl: false }).setView(${centerJSON}, 17);
          var farmerMarker = null;

          L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '© OpenStreetMap'
          }).addTo(map);

          var farmerIcon = L.divIcon({ className: 'farmer-icon', html: '🧑‍🌾', iconSize: [24, 24] });
          farmerMarker = L.marker(${centerJSON}, { icon: farmerIcon }).addTo(map);

          window.updateFarmerPosition = function(newCoords) {
            if (farmerMarker) farmerMarker.setLatLng(newCoords);
            if (${validPoints.length} < 4) map.panTo(newCoords);
          };

          var vertices = ${polygonPointsJSON};
          vertices.forEach(function(coord, idx) {
            L.circleMarker(coord, { color: '#E05A47', radius: 6, fillColor: '#E05A47', fillOpacity: 1 }).addTo(map);
          });

          if (vertices.length > 1) {
            var polygon = L.polygon(vertices, { color: '#2E6930', fillColor: '#2E6930', fillOpacity: 0.3 }).addTo(map);
            if (vertices.length === 4) map.fitBounds(polygon.getBounds(), { padding: [30, 30] });
          }

          function takeMapSnapshot() {
            setTimeout(function() {
              html2canvas(document.getElementById('map'), { useCORS: true, allowTaint: true }).then(function(canvas) {
                var base64Img = canvas.toDataURL('image/png');
                if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'SNAPSHOT', data: base64Img }));
                else window.parent.postMessage(JSON.stringify({ type: 'SNAPSHOT', data: base64Img }), '*');
              });
            }, 400);
          }

          window.addEventListener('message', function(e) { if (e.data === 'TRIGGER_SNAPSHOT') takeMapSnapshot(); });
        </script>
      </body>
      </html>
    `;
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
      <YStack space="$4" maxWidth={isDesktop ? 1200 : undefined} width="100%" alignSelf="center">
        
        <YStack space="$1">
          <Text color="$grafite" fontSize="$5" fontWeight="700">Mapeamento Topográfico</Text>
          <Text color="$gray10" fontSize="$2">Georreferencie suas roças salvando os vértices do polígono.</Text>
        </YStack>

        <XStack space="$5" flexWrap={isDesktop ? 'nowrap' : 'wrap'} alignItems="stretch" width="100%">
          
          <Card flex={2.5} minWidth={isDesktop ? 600 : '100%'} backgroundColor="white" borderRadius="$4" elevation="$1" overflow="hidden" minHeight={580}>
            {loadingLocation ? (
              <YStack flex={1} justifyContent="center" alignItems="center" space="$2">
                <Spinner size="large" color="#3F4E39" />
                <Text color="$gray10" fontSize="$2">Sincronizando coordenadas...</Text>
              </YStack>
            ) : mapImageUri ? (
              <YStack flex={1} padding="$4" space="$3" alignItems="center" justifyContent="center" backgroundColor="#FFF">
                <XStack space="$2" alignItems="center" alignSelf="flex-start">
                  <ImageIcon size={16} color="#2E6930" />
                  <Text color="$brandGreen" fontWeight="700" fontSize="$2">Polígono Concluído e Salvo</Text>
                </XStack>
                <Image source={{ uri: mapImageUri }} style={styles.capturedSnapshot} resizeMode="contain" />
              </YStack>
            ) : (
              Platform.OS === 'web' ? (
                <iframe srcDoc={generateLeafletHTML()} style={{ width: '100%', height: '100%', border: 'none' }} />
              ) : (
                <WebView ref={webViewRef} originWhitelist={['*']} source={{ html: generateLeafletHTML() }} onMessage={handleMessage} style={styles.map} />
              )
            )}
          </Card>

          <Card flex={1} minWidth={isDesktop ? 360 : '100%'} backgroundColor="white" padding="$4" borderRadius="$4" elevation="$1" justifyContent="space-between" minHeight={580}>
            <YStack space="$4">
              
              <YStack space="$2">
                <XStack space="$2" alignItems="center">
                  <Layers size={15} color="#3F4E39" />
                  <Label color="$grafite" fontWeight="700" fontSize="$2" padding={0}>Vincular Destino Geográfico</Label>
                </XStack>
                
                {cropsList.length === 0 ? (
                  <Text color="$gray10" fontSize="$2">Nenhuma roça cadastrada na aba Home.</Text>
                ) : (
                  <Select value={selectedCropId} onValueChange={setSelectedCropId} disableAdapt>
                    <Select.Trigger backgroundColor="$inputBg" borderRadius="$4" borderColor="#E6DEC9" disabled={!!mapImageUri}>
                      <Select.Value color="$grafite" />
                    </Select.Trigger>
                    <Select.Content backgroundColor="white" borderRadius="$4" elevation="$3">
                      <Select.Viewport padding="$2">
                        {cropsList.map((item, index) => (
                          <Select.Item index={index} key={item.id} value={item.id} padding="$2" borderRadius="$2">
                            <Select.ItemText color="$grafite">{item.title}</Select.ItemText>
                          </Select.Item>
                        ))}
                      </Select.Viewport>
                    </Select.Content>
                  </Select>
                )}
              </YStack>

              <YStack space="$2.5">
                <Text color="$grafite" fontWeight="700" fontSize="$2" borderBottomWidth={1} borderColor="#F4F4F4" paddingBottom="$1.5">Vértices Cardiais</Text>
                {errorMsg && <Text color="$terracota" fontSize="$2">{errorMsg}</Text>}

                <YStack space="$2.5">
                  {points.map((point, index) => (
                    <XStack key={index} alignItems="center" mt="$2" justifyContent="space-between" backgroundColor="$inputBg" padding="$3" borderRadius="$3" borderWidth={1} borderColor={point ? '#2E6930' : '#E6DEC9'}>
                      <YStack space="$1" flex={1}>
                        <Text color="$grafite" fontWeight="700" fontSize="$2">Ponto {index + 1}</Text>
                        <Text color={point ? '$brandGreen' : '$gray9'} fontSize="$2">
                          {point ? `Lat: ${point.latitude.toFixed(5)} | Lon: ${point.longitude.toFixed(5)}` : 'Aguardando...'}
                        </Text>
                      </YStack>
                      {/* 🟢 BOTÃO COM SPINNER DE CARREGAMENTO */}
                      <Button 
                        size="$2.5" 
                        backgroundColor={point ? '#2E6930' : '#3F4E39'} 
                        color="white" 
                        icon={capturingIndex === index ? undefined : Navigation} 
                        onPress={() => handleCapturePoint(index)} 
                        borderRadius="$4" 
                        disabled={!!mapImageUri || capturingIndex === index}
                      >
                        {capturingIndex === index ? (
                          <Spinner size="small" color="white" />
                        ) : (
                          <Text color="white" fontWeight="600" fontSize="$2">{point ? 'Refazer' : 'Salvar'}</Text>
                        )}
                      </Button>
                    </XStack>
                  ))}
                </YStack>
              </YStack>
            </YStack>

            <YStack space="$2" marginTop="$4">
              {savingSnapshot && (
                <XStack space="$2" justifyContent="center" padding="$2">
                  <Spinner color="#3F4E39" size="small" />
                  <Text color="$gray10" fontSize="$2">Salvando no banco de dados...</Text>
                </XStack>
              )}

              <XStack space="$3" width="100%" mt="$2">
                <Button flex={1} size="$3.5" backgroundColor="$inputBg" color="$grafite" icon={RefreshCw} onPress={handleResetPoints} borderRadius="$4">
                  <Text color="$grafite" fontWeight="600" fontSize="$2">{mapImageUri ? 'Novo Mapa' : 'Limpar'}</Text>
                </Button>
                <Button ml="$1" flex={1.5} size="$3.5" backgroundColor="#3F4E39" color="white" fontWeight="700" disabled={!isMappingComplete} opacity={isMappingComplete ? 1 : 0.5} borderRadius="$4" onPress={handleSaveRegion} icon={Save}>
                  <Text color="white" fontWeight="700" fontSize="$2">Salvar Região</Text>
                </Button>
              </XStack>
            </YStack>
          </Card>
        </XStack>

        <YStack space="$3" marginTop="$4">
          <Text color="$grafite" fontSize="$3" fontWeight="700">Polígonos Registrados</Text>
          {mappingsList.length === 0 && (
            <Card backgroundColor="white" padding="$5" borderRadius="$4" alignItems="center">
              <Text color="$gray10" fontWeight="600">Nenhum mapeamento foi salvo ainda.</Text>
            </Card>
          )}
          
          <XStack flexWrap="wrap" gap="$3">
            {mappingsList.map(item => (
              <Card key={item.id} backgroundColor="white" padding="$4" borderRadius="$4" elevation="$1" minWidth={300} flex={1}>
                <XStack space="$3" alignItems="center" justifyContent="space-between">
                  <XStack space="$3" alignItems="center">
                    <YStack backgroundColor="$inputBg" padding="$2" borderRadius="$3">
                      <MapPin size={24} color="#3F4E39" />
                    </YStack>
                    <YStack space="$1">
                      <Text color="$grafite" fontWeight="700" fontSize="$4">{getCropTitle(item.cropId)}</Text>
                      <Text color="$gray10" fontSize="$2">Área demarcada via satélite/GPS</Text>
                    </YStack>
                  </XStack>
                  <Button size="$3" circular chromeless backgroundColor="#FDF2E9" icon={<Trash2 size={16} color="#E05A47" />} onPress={() => handleDeleteMapping(item)} />
                </XStack>
              </Card>
            ))}
          </XStack>
        </YStack>

      </YStack>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3EBDE' },
  scrollContent: { padding: 20, paddingBottom: 40 },
  map: { flex: 1, width: '100%', height: '100%' },
  capturedSnapshot: { width: '100%', flex: 1, minHeight: 480, borderRadius: 6, borderWidth: 1, borderColor: '#E6DEC9' }
});