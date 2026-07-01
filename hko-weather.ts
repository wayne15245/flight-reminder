/**
 * HKO Weather Data Fetcher
 * Uses HKO RSS feed with corrected weather icon mapping
 */

import axios from 'axios';
import * as cheerio from 'cheerio';

interface HKOWeatherResponse {
  success: boolean;
  temperature?: string;
  humidity?: string;
  weatherDescription?: string;
  weatherIcon?: string;
  lastUpdated?: string;
  error?: string;
  // Weather warnings
  hasLightningWarning?: boolean; // 閃電警告
  hasAmberRainWarning?: boolean; // 黃雨警告
  hasRedRainWarning?: boolean; // 紅雨警告
  hasBlackRainWarning?: boolean; // 黑雨警告
  warnings?: string[]; // List of active warnings
}

const HKO_WEATHER_RSS_URL = 'https://rss.weather.gov.hk/rss/CurrentWeather.xml';

function mapWeatherIcon(iconName: string): { icon: string; description: string } {
  const iconNum = parseInt(iconName.replace('pic', ''));
  if (isNaN(iconNum)) return { icon: 'cloudy', description: '多雲' };

  if (iconNum >= 50 && iconNum <= 54) return { icon: 'sunny', description: '晴' };
  if (iconNum === 60) return { icon: 'cloudy', description: '多雲' };
  if (iconNum === 61) return { icon: 'overcast', description: '陰' };
  if (iconNum === 62) return { icon: 'rainy', description: '小雨' };
  if (iconNum === 63) return { icon: 'rainy', description: '雨' };
  if (iconNum === 64) return { icon: 'rainy', description: '大雨' };
  if (iconNum === 65) return { icon: 'thunderstorm', description: '雷暴' };
  if (iconNum >= 70 && iconNum <= 77) return { icon: 'sunny', description: '晴' };
  if (iconNum === 80) return { icon: 'cloudy', description: '有風' };
  if (iconNum === 81) return { icon: 'sunny', description: '乾燥' };
  if (iconNum === 82) return { icon: 'cloudy', description: '潮濕' };
  if (iconNum === 83) return { icon: 'foggy', description: '霧' };
  if (iconNum === 84) return { icon: 'foggy', description: '薄霧' };
  if (iconNum === 85) return { icon: 'cloudy', description: '霧霾' };
  if (iconNum >= 90 && iconNum <= 93) return { icon: 'sunny', description: '溫度' };

  if (iconNum <= 2) return { icon: 'sunny', description: '晴' };
  if (iconNum <= 4) return { icon: 'cloudy', description: '多雲' };
  if (iconNum <= 6) return { icon: 'overcast', description: '陰' };
  if (iconNum <= 8) return { icon: 'rainy', description: '有驟雨' };
  if (iconNum <= 10) return { icon: 'rainy', description: '雨' };
  if (iconNum <= 12) return { icon: 'thunderstorm', description: '有雷暴' };

  return { icon: 'cloudy', description: '多雲' };
}

export async function fetchHKOWeatherFromAPI(): Promise<HKOWeatherResponse> {
  try {
    const response = await axios.get(HKO_WEATHER_RSS_URL, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
      timeout: 10000,
    });

    const $ = cheerio.load(response.data);
    let temperature = '', humidity = '', weatherIcon = 'unknown', weatherDescription = '';
    const description = $('item description').first().text();
    const tempMatch = description.match(/Air temperature\s*:\s*([\d.]+)\s*degrees/);
    if (tempMatch) temperature = tempMatch[1];
    const humidityMatch = description.match(/Relative Humidity\s*:\s*([\d.]+)\s*per cent/);
    if (humidityMatch) humidity = humidityMatch[1];

    const rawXml = response.data as string;
    const iconMatch = rawXml.match(/rss\.weather\.gov\.hk\/img\/(pic\d+)\.png/);
    if (iconMatch) {
      const mapped = mapWeatherIcon(iconMatch[1]);
      weatherIcon = mapped.icon;
      weatherDescription = mapped.description;
    }

    const warnings: string[] = [];
    let hasLightningWarning = false, hasAmberRainWarning = false, hasRedRainWarning = false, hasBlackRainWarning = false;

    if (/lightning|thunderstorm/i.test(rawXml)) {
      hasLightningWarning = true;
      warnings.push('Lightning');
    }

    if (/black\s+rain|黑雨|black\s+warning/i.test(rawXml) || rawXml.includes('BLACK RAIN')) {
      hasBlackRainWarning = true;
      warnings.push('Black Rain');
    } else if (/red\s+rain|紅雨|red\s+warning/i.test(rawXml) || rawXml.includes('RED RAIN') || rawXml.includes('🔴')) {
      hasRedRainWarning = true;
      warnings.push('Red Rain');
    } else if (/amber\s+rain|黃雨|yellow\s+rain|amber\s+warning/i.test(rawXml) || rawXml.includes('AMBER RAIN') || rawXml.includes('🟡')) {
      hasAmberRainWarning = true;
      warnings.push('Amber Rain');
    }

    return {
      success: true, temperature, humidity, weatherDescription, weatherIcon,
      lastUpdated: new Date().toISOString(),
      hasLightningWarning, hasAmberRainWarning, hasRedRainWarning, hasBlackRainWarning,
      warnings: warnings.length > 0 ? warnings : undefined,
    };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
  }
}
