import CreatableSelect from 'react-select/creatable';
import React, { useState, useEffect } from 'react';
import { MasterLocation } from './types';
import toast from 'react-hot-toast';

interface Props {
  label: string;
  typeCode: 'HOTEL' | 'ATTRACTION' | 'TOUR' | 'ROOM_TYPE';
  value: string;
  onChange: (val: string) => void;
  locations: MasterLocation[];
  onLocationsUpdated: () => void;
  required?: boolean;
  valueKey?: 'id' | 'name';
}

export const InlineLocationManager: React.FC<Props> = ({ label, typeCode, value, onChange, locations, onLocationsUpdated, required, valueKey = 'id' }) => {
  const [isManaging, setIsManaging] = useState(false);
  const [locatypeId, setLocatypeId] = useState<string>('');
  const [newName, setNewName] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  // สถานะสำหรับฟอร์มสร้างรายการด่วนเมื่อผู้ใช้พิมพ์ชื่อใหม่แล้วกด Create (Auto-Create on Type)
  const [quickCreateName, setQuickCreateName] = useState<string | null>(null);
  const [quickCreateAddress, setQuickCreateAddress] = useState<string>('');

  const filteredLocations = locations.filter(l => l.locatype?.locatype_code === typeCode);

  // ค้นหาข้อมูลสถานที่ที่กำลังเลือกอยู่ในปัจจุบันเพื่อแสดงที่อยู่ (Address)
  const selectedLocation = filteredLocations.find(l => (valueKey === 'name' ? l.location_name === value : l.id === value))
    || locations.find(l => (valueKey === 'name' ? l.location_name === value : l.id === value));

  useEffect(() => {
    // ดึงข้อมูลประเภทสถานที่ (Location Type) เพื่อนำ ID ไปใช้ตอนสร้างรายการใหม่
    fetch('/api/master-locatypes', { headers: {} })
      .then(res => res.json())
      .then(data => {
        const type = data.find((t: any) => t.locatype_code === typeCode);
        if (type) setLocatypeId(type.id);
      })
      .catch(err => console.error(err));
  }, [typeCode]);

  // ฟังก์ชันสร้างรหัสสถานที่อัตโนมัติ (Auto-Generate Code) โดยผู้ใช้ไม่ต้องคิดรหัสเอง
  const generateAutoCode = (name: string) => {
    const prefixMap: Record<string, string> = {
      HOTEL: 'HTL',
      ATTRACTION: 'ATT',
      TOUR: 'TUR',
      ROOM_TYPE: 'RM',
    };
    const prefix = prefixMap[typeCode] || 'LOC';
    const cleanAlpha = name.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4) || 'NEW';
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    return `${prefix}-${cleanAlpha}-${randomSuffix}`;
  };

  // ฟังก์ชันบันทึกสถานที่ใหม่ลงฐานข้อมูลอัตโนมัติเมื่อผู้ใช้พิมพ์ชื่อใหม่
  const executeAutoCreate = async (nameToCreate: string, addressToCreate: string) => {
    if (!locatypeId) {
      toast.error('ไม่พบข้อมูลประเภทสถานที่ กรุณาลองใหม่อีกครั้ง');
      return;
    }

    try {
      setIsCreating(true);
      const autoCode = generateAutoCode(nameToCreate);
      const res = await fetch('/api/master-locations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          location_code: autoCode,
          location_name: nameToCreate.trim(),
          location_address: addressToCreate.trim(),
          location_locatype: locatypeId
        })
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'ไม่สามารถสร้างรายการใหม่ได้');
      }

      const createdLocation = await res.json();
      toast.success(`เพิ่ม "${createdLocation.location_name}" ลงในระบบเรียบร้อยแล้ว!`);

      // อัปเดตรายการสถานที่และเลือกค่าที่เพิ่งสร้างให้ทันทีโดยอัตโนมัติ
      onLocationsUpdated();
      onChange(valueKey === 'name' ? createdLocation.location_name : createdLocation.id);
      setQuickCreateName(null);
      setQuickCreateAddress('');
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setIsCreating(false);
    }
  };

  // เมื่อผู้ใช้พิมพ์ชื่อใหม่ในช่องค้นหาแล้วกด "+ Create ..."
  const handleCreateOption = async (inputValue: string) => {
    const trimmed = inputValue.trim();
    if (!trimmed) return;

    // หากเป็นประเภทที่มีที่อยู่ (เช่น HOTEL, ATTRACTION, TOUR) และเลือกด้วย ID ให้เปิดช่องกรอกที่อยู่ด่วน
    if (typeCode === 'HOTEL' && valueKey === 'id') {
      setQuickCreateName(trimmed);
      setQuickCreateAddress('');
    } else {
      // สำหรับประเภทที่ไม่ต้องใช้ที่อยู่ (เช่น ROOM_TYPE หรือ Pick Up Hotel ที่เก็บแค่ชื่อ) ให้สร้างและเลือกทันที
      await executeAutoCreate(trimmed, '');
    }
  };

  const handleAdd = async () => {
    if (!newName) {
      toast.error('กรุณาระบุชื่อสถานที่ (Name)');
      return;
    }
    if (!locatypeId) {
      toast.error('System error: Location type not found');
      return;
    }

    // หากไม่ได้กรอก Code ให้ระบบสร้างให้อัตโนมัติ
    const codeToUse = newCode.trim() || generateAutoCode(newName);

    try {
      setIsCreating(true);
      const res = await fetch('/api/master-locations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          location_code: codeToUse,
          location_name: newName.trim(),
          location_address: newAddress.trim(),
          location_locatype: locatypeId
        })
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Failed to add location');
      }
      const createdLocation = await res.json();
      toast.success('เพิ่มข้อมูลเรียบร้อยแล้ว!');
      setNewName('');
      setNewCode('');
      setNewAddress('');
      onLocationsUpdated();
      // เลือกรายการที่เพิ่งสร้างให้ทันที
      onChange(valueKey === 'name' ? createdLocation.location_name : createdLocation.id);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setIsCreating(false);
    }
  };

  const handleDelete = async (loc: MasterLocation) => {
    if (!window.confirm('คุณแน่ใจหรือไม่ว่าต้องการลบรายการนี้?')) return;
    try {
      const res = await fetch(`/api/master-locations/${loc.id}`, {
        method: 'DELETE',
        headers: {}
      });
      if (!res.ok) throw new Error('Failed to delete location');
      
      if (valueKey === 'name' && value === loc.location_name) onChange('');
      else if (valueKey === 'id' && value === loc.id) onChange('');
      
      toast.success('ลบรายการเรียบร้อยแล้ว!');
      onLocationsUpdated();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const handleEdit = async (loc: MasterLocation) => {
    const newLocName = window.prompt('แก้ไขชื่อ (Edit Name):', loc.location_name);
    if (newLocName === null) return;

    const newLocAddr = window.prompt('แก้ไขที่อยู่ (Edit Address):', loc.location_address || '');
    if (newLocAddr === null) return;

    try {
      const res = await fetch(`/api/master-locations/${loc.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          location_name: newLocName,
          location_address: newLocAddr
        })
      });
      if (!res.ok) throw new Error('Failed to update location');
      toast.success('อัปเดตข้อมูลเรียบร้อยแล้ว!');
      onLocationsUpdated();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  return (
    <div className="w-full">
      <label className="block text-sm text-gray-700">
        {label} {required && <span className="text-red-500">*</span>}
        <span className="text-xs text-gray-400 font-normal ml-2">(พิมพ์ค้นหา หรือพิมพ์ชื่อใหม่แล้วกด Enter เพื่อเพิ่มอัตโนมัติ)</span>
      </label>
      <div className="flex space-x-2 mt-1">
        <div className="flex-1">
          <CreatableSelect
            isClearable
            isDisabled={isCreating}
            isLoading={isCreating}
            options={filteredLocations.map(h => ({
              value: valueKey === 'name' ? h.location_name : h.id,
              label: h.location_name
            }))}
            value={value ? { value: value, label: selectedLocation?.location_name || value } : null}
            onChange={(newValue: any) => {
              setQuickCreateName(null);
              onChange(newValue ? newValue.value : '');
            }}
            onCreateOption={handleCreateOption}
            placeholder={`ค้นหา หรือพิมพ์ชื่อ ${label} ใหม่เพื่อเพิ่มทันที...`}
            formatCreateLabel={(inputValue) => `➕ เพิ่ม "${inputValue}" เป็น ${label} ใหม่ทันที`}
            styles={{
              control: (base) => ({
                ...base,
                minHeight: '42px',
                borderColor: '#e5e7eb',
                borderRadius: '0.375rem',
              })
            }}
          />
        </div>
        <button 
          type="button" 
          onClick={() => setIsManaging(!isManaging)}
          className="bg-gray-100 border border-gray-300 text-gray-700 px-3 py-2 rounded hover:bg-gray-200 shadow-sm flex-shrink-0"
        >
          ⚙️ Manage
        </button>
      </div>

      {/* แสดงที่อยู่ของโรงแรมที่เลือกอยู่ปัจจุบัน เพื่อให้ตรวจสอบความถูกต้องได้ทันที */}
      {typeCode === 'HOTEL' && valueKey === 'id' && selectedLocation && !quickCreateName && (
        <div className="mt-1.5 text-xs text-gray-600 bg-gray-50 px-3 py-1.5 rounded border border-gray-200 flex justify-between items-center">
          <div>
            <span className="font-semibold text-gray-700">Address: </span>
            {selectedLocation.location_address || <span className="text-amber-600 italic">ยังไม่ได้ระบุที่อยู่โรงแรม</span>}
          </div>
          <button
            type="button"
            onClick={() => handleEdit(selectedLocation)}
            className="text-blue-600 hover:underline ml-2 font-medium flex-shrink-0"
          >
            แก้ไขที่อยู่
          </button>
        </div>
      )}

      {/* กล่องกรอกที่อยู่ด่วนเมื่อผู้ใช้พิมพ์ชื่อโรงแรมใหม่ (Auto-Create on Type) */}
      {quickCreateName && (
        <div className="mt-2 p-3 bg-blue-50 border border-blue-200 rounded-md shadow-sm space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-sm font-bold text-blue-900">
              ➕ เพิ่ม{label}ใหม่: <span className="underline">{quickCreateName}</span>
            </span>
            <button
              type="button"
              onClick={() => setQuickCreateName(null)}
              className="text-xs text-gray-500 hover:text-gray-700"
            >
              ✕ ยกเลิก
            </button>
          </div>
          <div>
            <label className="block text-xs font-medium text-blue-800 mb-1">
              ที่อยู่โรงแรม / เบอร์โทรศัพท์ (Address) - จะแสดงบนใบ Service Voucher:
            </label>
            <input
              type="text"
              autoFocus
              placeholder="กรอกที่อยู่และเบอร์โทรโรงแรม (หรือเว้นว่างไว้แล้วกดบันทึกได้เลย)..."
              value={quickCreateAddress}
              onChange={(e) => setQuickCreateAddress(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  executeAutoCreate(quickCreateName, quickCreateAddress);
                }
              }}
              className="w-full p-2 text-sm border border-blue-300 rounded bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="flex justify-end space-x-2">
            <button
              type="button"
              disabled={isCreating}
              onClick={() => executeAutoCreate(quickCreateName, quickCreateAddress)}
              className="bg-blue-600 text-white px-4 py-1.5 text-sm rounded hover:bg-blue-700 font-medium disabled:opacity-50"
            >
              {isCreating ? 'กำลังบันทึก...' : '✓ บันทึกและเลือกใช้ทันที'}
            </button>
          </div>
        </div>
      )}

      {isManaging && (
        <div className="mt-3 p-4 bg-gray-50 border border-gray-200 rounded-md shadow-inner">
          <h5 className="font-bold text-sm text-gray-800 mb-2">Manage {label}</h5>
          
          <ul className="mb-3 max-h-40 overflow-y-auto bg-white border border-gray-200 rounded">
            {filteredLocations.map(t => (
              <li key={t.id} className="flex justify-between items-center p-2 border-b last:border-0 hover:bg-gray-50">
                <span className="text-sm font-medium text-gray-700">{t.location_name} <span className="text-xs text-gray-400">({t.location_code})</span></span>
                <div className="space-x-3">
                  <button type="button" onClick={() => handleEdit(t)} className="text-xs text-indigo-600 hover:text-indigo-900 font-semibold">Edit</button>
                  <button type="button" onClick={() => handleDelete(t)} className="text-xs text-red-600 hover:text-red-900 font-semibold">Delete</button>
                </div>
              </li>
            ))}
            {filteredLocations.length === 0 && (
              <li className="p-2 text-sm text-gray-500 text-center">No locations found.</li>
            )}
          </ul>
          
          <div className="flex flex-col space-y-2 mt-2">
            <div className="flex space-x-2">
              <input 
                type="text" 
                placeholder="Code (เว้นว่างให้สร้างอัตโนมัติได้)" 
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                className="w-1/3 p-2 text-sm border rounded"
              />
              <input 
                type="text" 
                placeholder="Name..." 
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="flex-1 p-2 text-sm border rounded"
              />
            </div>
            <div className="flex space-x-2">
              <input 
                type="text" 
                placeholder="Address (Optional)" 
                value={newAddress}
                onChange={(e) => setNewAddress(e.target.value)}
                className="flex-1 p-2 text-sm border rounded"
              />
              <button 
                type="button" 
                disabled={isCreating}
                onClick={handleAdd}
                className="bg-blue-600 text-white px-4 py-2 text-sm rounded hover:bg-blue-700 font-medium whitespace-nowrap disabled:opacity-50"
              >
                + Add
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};



