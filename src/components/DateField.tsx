import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from './Button';
import { dateToYmd, formatDisplay, ymdToDate } from './dateField.utils';
import { useColors } from './theme';

export interface DateFieldProps {
  label: string;
  /** YYYY-MM-DD ('' when empty) */
  value: string;
  onChange: (v: string) => void;
  error?: string;
  /** YYYY-MM-DD */
  minimumDate?: string;
  /** YYYY-MM-DD */
  maximumDate?: string;
  testID?: string;
}

const LOCALE = 'es-CL';

export function DateField({ label, value, onChange, error, minimumDate, maximumDate, testID }: DateFieldProps) {
  const c = useColors();
  const [iosOpen, setIosOpen] = useState(false);
  const [draft, setDraft] = useState<Date>(new Date());

  const min = ymdToDate(minimumDate);
  const max = ymdToDate(maximumDate);
  const current = () => {
    let d = ymdToDate(value) ?? new Date();
    if (max && d > max) d = max;
    if (min && d < min) d = min;
    return d;
  };

  const open = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: current(),
        mode: 'date',
        display: 'calendar',
        minimumDate: min,
        maximumDate: max,
        onValueChange: (_e, d) => onChange(dateToYmd(d)),
      });
    } else {
      setDraft(current());
      setIosOpen(true);
    }
  };

  const text = formatDisplay(value);
  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, { color: c.text }]}>{label}</Text>
      <Pressable
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${text || 'sin fecha'}`}
        testID={testID}
        style={[styles.input, { backgroundColor: c.card, borderColor: error ? c.danger : c.border }]}
      >
        <Text style={{ color: text ? c.text : c.muted, fontSize: 16 }}>{text || 'DD-MM-AAAA'}</Text>
      </Pressable>
      {error ? <Text style={[styles.error, { color: c.danger }]}>{error}</Text> : null}
      {Platform.OS === 'ios' ? (
        <Modal visible={iosOpen} transparent animationType="slide" onRequestClose={() => setIosOpen(false)}>
          <View style={styles.backdrop}>
            <View style={[styles.sheet, { backgroundColor: c.card }]}>
              <DateTimePicker
                value={draft}
                mode="date"
                display="inline"
                locale={LOCALE}
                minimumDate={min}
                maximumDate={max}
                themeVariant={c.bg === '#0f1115' ? 'dark' : 'light'}
                onValueChange={(_e, d) => setDraft(d)}
              />
              <Button
                title="Listo"
                onPress={() => {
                  onChange(dateToYmd(draft));
                  setIosOpen(false);
                }}
              />
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '600', marginBottom: 6 },
  input: { borderWidth: 1, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 12 },
  error: { fontSize: 13, marginTop: 4 },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { padding: 16, paddingBottom: 32, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
});
