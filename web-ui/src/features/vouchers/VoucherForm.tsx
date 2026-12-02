import React, { useState, useEffect } from 'react';
import { CreateVoucherPayload } from './types';
import toast from 'react-hot-toast';
import { usePermissions } from '../../hooks/usePermissions';

interface Props {
  isLoading: boolean;
  initialData?: any;
  onSubmit: (data: CreateVoucherPayload) => Promise<void>;
  onCancel: () => void;
}

export const VoucherForm: React.FC<Props> = ({ isLoading, initialData, onSubmit, onCancel }) => {
  const { canPrint } = usePermissions();

  // ดึงข้อมูลเริ่มต้นโดยรองรับทั้งคอลัมน์ Text ใหม่และข้อมูล relation เดิม (สำหรับ Voucher เก่า)
  const [formData, setFormData] = useState<Partial<CreateVoucherPayload>>(() => {
    if (initialData) {
      return {
        ...initialData,
        hotel_name: initialData.hotel_name || initialData.hotel?.location_name || '',
        hotel_address: initialData.hotel_address || initialData.hotel?.location_address || '',
        attraction_name: initialData.attraction_name || initialData.attraction?.location_name || '',
        tour_name: initialData.tour_name || initialData.tour?.location_name || '',
        pickup_location: initialData.pickup_location || initialData.pickup_hotel?.location_name || '',
      };
    }
    return {
      voucher_issue_date: new Date().toISOString().substring(0, 10),
      voucher_status: 'Confirmed',
      voucher_type: 'HOTEL',
      voucher_guest_name: '',
      voucher_company: '',
      guest_mobile: '',
      pax_adult: 2,
      pax_child: 0,
      child_age: '',
      pax_infant: 0,
    };
  });

  // Fetch next voucher number preview for new vouchers
  useEffect(() => {
    if (!initialData && formData.voucher_issue_date) {
      const dateString = formData.voucher_issue_date.substring(0, 10);
      fetch(`/api/vouchers/next-number?date=${dateString}`)
        .then(r => r.json())
        .then(data => {
          if (data.voucher_no) {
            setFormData(prev => ({ ...prev, voucher_no: data.voucher_no }));
          }
        })
        .catch(err => console.error('Failed to get next voucher number preview', err));
    }
  }, [formData.voucher_issue_date, initialData]);

  useEffect(() => {
    if (formData.check_in_date && formData.check_out_date) {
      const checkIn = new Date(formData.check_in_date);
      const checkOut = new Date(formData.check_out_date);
      if (!isNaN(checkIn.getTime()) && !isNaN(checkOut.getTime())) {
        const diffTime = checkOut.getTime() - checkIn.getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        if (diffDays >= 0 && formData.nights !== diffDays) {
          setFormData(prev => ({ ...prev, nights: diffDays }));
        }
      }
    }
  }, [formData.check_in_date, formData.check_out_date]);

  const handleChange = (field: keyof CreateVoucherPayload, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.voucher_guest_name?.trim()) {
      toast.error('Guest name is required');
      return;
    }

    if (formData.voucher_type === 'HOTEL' && !formData.hotel_name?.trim()) {
      toast.error('Hotel name is required');
      return;
    }

    if ((formData.voucher_type === 'LOCAL ATTRACTION' || formData.voucher_type === 'SHARING TOUR') && !formData.visit_date) {
      toast.error('Visit Date is required');
      return;
    }

    if (formData.voucher_type === 'SHARING TOUR' && !formData.tour_name?.trim()) {
      toast.error('Tour name is required');
      return;
    }

    if (formData.voucher_type === 'LOCAL ATTRACTION' && !formData.attraction_name?.trim()) {
      toast.error('Attraction name is required');
      return;
    }
    
    // แปลงวันที่ให้อยู่ในรูปแบบ ISO ก่อนส่งไปยัง Backend
    const payload: any = { ...formData };
    if (payload.voucher_issue_date) payload.voucher_issue_date = new Date(payload.voucher_issue_date).toISOString();
    if (payload.check_in_date) payload.check_in_date = new Date(payload.check_in_date).toISOString();
    if (payload.check_out_date) payload.check_out_date = new Date(payload.check_out_date).toISOString();
    if (payload.visit_date) payload.visit_date = new Date(payload.visit_date).toISOString();

    // ตัดฟิลด์ relation แบบอ่านอย่างเดียวออก และล้างคอลัมน์ FK เดิมที่ว่าง
    delete payload.hotel;
    delete payload.attraction;
    delete payload.tour;
    delete payload.pickup_hotel;
    if (!payload.hotel_id) delete payload.hotel_id;
    if (!payload.attraction_id) delete payload.attraction_id;
    if (!payload.tour_id) delete payload.tour_id;
    if (!payload.pickup_hotel_id) delete payload.pickup_hotel_id;

    onSubmit(payload as CreateVoucherPayload);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      
      {/* 0. Document Status */}
      <div className="bg-white p-4 rounded border border-gray-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex-1">
          <h4 className="font-bold text-gray-800">Voucher Details</h4>
          <p className="text-xs text-gray-500 mt-1">
            <strong>Waiting:</strong> Pending hotel/tour response.<br/>
            <strong>Confirmed:</strong> Default when created. Ready for guest.<br/>
            <strong>Cancelled:</strong> Voided/Refunded.
          </p>
        </div>
        <div className="flex gap-4 items-center">
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1 uppercase tracking-wide">Voucher No.</label>
            <input 
              type="text" 
              value={formData.voucher_no || ''} 
              onChange={e => handleChange('voucher_no', e.target.value)}
              placeholder="Auto-generated"
              className="w-36 p-2 text-sm border rounded font-bold text-blue-700 bg-blue-50 focus:bg-white outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1 uppercase tracking-wide">Status</label>
            <select
              value={formData.voucher_status || 'Confirmed'}
              onChange={e => handleChange('voucher_status', e.target.value)}
              className="w-36 p-2 text-sm border rounded font-medium text-green-700 bg-green-50 outline-none focus:ring-2 focus:ring-green-500"
            >
              <option value="Waiting">Waiting</option>
              <option value="Confirmed">Confirmed</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>
        </div>
      </div>

      {/* 1. Guest Details */}
      <div className="bg-blue-50 p-4 rounded border border-blue-100">
        <h4 className="font-bold text-blue-900 mb-4">1. Guest Information</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm text-gray-700">Guest Name *</label>
            <input type="text" required value={formData.voucher_guest_name || ''} onChange={e => handleChange('voucher_guest_name', e.target.value)} className="mt-1 w-full p-2 border rounded" />
          </div>
          <div>
            <label className="block text-sm text-gray-700">Mobile</label>
            <input type="text" value={formData.guest_mobile || ''} onChange={e => handleChange('guest_mobile', e.target.value)} className="mt-1 w-full p-2 border rounded" />
          </div>
        </div>
        <div className="grid grid-cols-4 gap-4 mt-4">
          <div>
            <label className="block text-sm text-gray-700">Adult PAX</label>
            <input type="number" min="0" value={formData.pax_adult || 0} onChange={e => handleChange('pax_adult', parseInt(e.target.value) || 0)} className="mt-1 w-full p-2 border rounded" />
          </div>
          <div>
            <label className="block text-sm text-gray-700">Child PAX</label>
            <input type="number" min="0" value={formData.pax_child || 0} onChange={e => handleChange('pax_child', parseInt(e.target.value) || 0)} className="mt-1 w-full p-2 border rounded" />
          </div>
          <div>
            <label className="block text-sm text-gray-700">Child Age</label>
            <input type="text" placeholder="e.g. 5, 8" value={formData.child_age || ''} onChange={e => handleChange('child_age', e.target.value)} className="mt-1 w-full p-2 border rounded" />
          </div>
          <div>
            <label className="block text-sm text-gray-700">Infant PAX</label>
            <input type="number" min="0" value={formData.pax_infant || 0} onChange={e => handleChange('pax_infant', parseInt(e.target.value) || 0)} className="mt-1 w-full p-2 border rounded" />
          </div>
        </div>
      </div>

      {/* 2. Voucher Type */}
      <div className="bg-gray-50 p-4 rounded border border-gray-200">
        <h4 className="font-bold text-gray-800 mb-4">2. Voucher Type</h4>
        <select 
          value={formData.voucher_type} 
          onChange={e => handleChange('voucher_type', e.target.value)} 
          className="w-full p-2 border rounded bg-white font-bold text-blue-700"
        >
          <option value="HOTEL">Hotel</option>
          <option value="LOCAL ATTRACTION">Local Attraction</option>
          <option value="SHARING TOUR">Sharing Tour</option>
        </select>
      </div>

      {/* 3. Dynamic Section */}
      <div className="p-4 rounded border border-gray-200">
        <h4 className="font-bold text-gray-800 mb-4">3. Booking Details</h4>
        
        {formData.voucher_type === 'HOTEL' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-sm text-gray-700">Hotel <span className="text-red-500">*</span></label>
              <input
                type="text"
                required
                placeholder="Enter hotel name..."
                value={formData.hotel_name || ''}
                onChange={e => handleChange('hotel_name', e.target.value)}
                className="mt-1 w-full p-2 border rounded"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm text-gray-700">Hotel Address</label>
              <input
                type="text"
                placeholder="Enter hotel address and phone number..."
                value={formData.hotel_address || ''}
                onChange={e => handleChange('hotel_address', e.target.value)}
                className="mt-1 w-full p-2 border rounded"
              />
            </div>
            <div>
              <label className="block text-sm text-gray-700">Check In Date</label>
              <input type="date" value={formData.check_in_date?.substring(0, 10) || ''} onChange={e => handleChange('check_in_date', e.target.value)} className="mt-1 w-full p-2 border rounded" />
            </div>
            <div>
              <label className="block text-sm text-gray-700">Check Out Date</label>
              <input type="date" value={formData.check_out_date?.substring(0, 10) || ''} onChange={e => handleChange('check_out_date', e.target.value)} className="mt-1 w-full p-2 border rounded" />
            </div>
            <div>
              <label className="block text-sm text-gray-700">Nights</label>
              <input type="number" value={formData.nights || ''} onChange={e => handleChange('nights', parseInt(e.target.value) || 0)} className="mt-1 w-full p-2 border rounded" />
            </div>
            <div>
              <label className="block text-sm text-gray-700">Rooms</label>
              <input type="number" value={formData.rooms || ''} onChange={e => handleChange('rooms', parseInt(e.target.value) || 0)} className="mt-1 w-full p-2 border rounded" />
            </div>
            <div>
              <label className="block text-sm text-gray-700">Room Type</label>
              <input
                type="text"
                placeholder="e.g. Superior Room, Deluxe Room..."
                value={formData.room_type || ''}
                onChange={e => handleChange('room_type', e.target.value)}
                className="mt-1 w-full p-2 border rounded"
              />
            </div>
            <div>
              <label className="block text-sm text-gray-700">Breakfast</label>
              <input
                type="text"
                placeholder="e.g. BREAKFAST, NO BREAKFAST..."
                value={formData.breakfast || ''}
                onChange={e => handleChange('breakfast', e.target.value)}
                className="mt-1 w-full p-2 border rounded"
              />
            </div>
          </div>
        )}

        {formData.voucher_type === 'LOCAL ATTRACTION' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-sm text-gray-700">Attraction <span className="text-red-500">*</span></label>
              <input
                type="text"
                required
                placeholder="Enter attraction name..."
                value={formData.attraction_name || ''}
                onChange={e => handleChange('attraction_name', e.target.value)}
                className="mt-1 w-full p-2 border rounded"
              />
            </div>
            <div>
              <label className="block text-sm text-gray-700">Date of Visit</label>
              <input type="date" value={formData.visit_date?.substring(0, 10) || ''} onChange={e => handleChange('visit_date', e.target.value)} className="mt-1 w-full p-2 border rounded" />
            </div>
            <div>
              <label className="block text-sm text-gray-700">Number of Person</label>
              <input type="number" value={formData.person_count || ''} onChange={e => handleChange('person_count', parseInt(e.target.value) || 0)} className="mt-1 w-full p-2 border rounded" />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm text-gray-700">Entrance Ticket Type</label>
              <input type="text" value={formData.entrance_ticket || ''} onChange={e => handleChange('entrance_ticket', e.target.value)} className="mt-1 w-full p-2 border rounded" />
            </div>
          </div>
        )}

        {formData.voucher_type === 'SHARING TOUR' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-sm text-gray-700">Tour <span className="text-red-500">*</span></label>
              <input
                type="text"
                required
                placeholder="Enter tour name..."
                value={formData.tour_name || ''}
                onChange={e => handleChange('tour_name', e.target.value)}
                className="mt-1 w-full p-2 border rounded"
              />
            </div>
            <div>
              <label className="block text-sm text-gray-700">Date of Visit</label>
              <input type="date" value={formData.visit_date?.substring(0, 10) || ''} onChange={e => handleChange('visit_date', e.target.value)} className="mt-1 w-full p-2 border rounded" />
            </div>
            <div>
              <label className="block text-sm text-gray-700">Number of Person</label>
              <input type="number" value={formData.person_count || ''} onChange={e => handleChange('person_count', parseInt(e.target.value) || 0)} className="mt-1 w-full p-2 border rounded" />
            </div>
            <div>
              <label className="block text-sm text-gray-700">Pick Up Hotel <span className="text-red-500">*</span></label>
              <input
                type="text"
                required
                placeholder="Enter pick up hotel..."
                value={formData.pickup_location || ''}
                onChange={e => handleChange('pickup_location', e.target.value)}
                className="mt-1 w-full p-2 border rounded"
              />
            </div>
            <div>
              <label className="block text-sm text-gray-700">Pick Up Time</label>
              <input type="text" placeholder="e.g. 07:30 AM" value={formData.pickup_time || ''} onChange={e => handleChange('pickup_time', e.target.value)} className="mt-1 w-full p-2 border rounded" />
            </div>
          </div>
        )}
      </div>

      {/* 4. Shared Footer */}
      <div className="bg-gray-50 p-4 rounded border border-gray-200">
        <h4 className="font-bold text-gray-800 mb-4">4. Confirmation Details</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm text-gray-700">Confirmation Number</label>
            <input type="text" value={formData.conf_no || ''} onChange={e => handleChange('conf_no', e.target.value)} className="mt-1 w-full p-2 border rounded" />
          </div>
          <div>
            <label className="block text-sm text-gray-700">Payment By</label>
            <input type="text" value={formData.payment_by || ''} onChange={e => handleChange('payment_by', e.target.value)} className="mt-1 w-full p-2 border rounded" />
          </div>
          <div>
            <label className="block text-sm text-gray-700">Confirmed By</label>
            <input type="text" value={formData.conf_by || ''} onChange={e => handleChange('conf_by', e.target.value)} className="mt-1 w-full p-2 border rounded" />
          </div>
          <div>
            <label className="block text-sm text-gray-700">Issue Date</label>
            <input type="date" value={formData.voucher_issue_date?.substring(0, 10) || ''} onChange={e => handleChange('voucher_issue_date', e.target.value)} className="mt-1 w-full p-2 border rounded" />
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm text-gray-700">Remarks</label>
            <textarea value={formData.remarks || ''} onChange={e => handleChange('remarks', e.target.value)} className="mt-1 w-full p-2 border rounded" rows={2}></textarea>
          </div>
        </div>
      </div>

      {/* 5. Audit Log (History) */}
      {initialData && (
        <div className="bg-blue-50 p-4 rounded border border-blue-100 flex justify-between items-center text-sm">
          <div>
            <span className="text-gray-500 block text-xs uppercase font-bold tracking-wider">Created By</span>
            <span className="font-medium text-blue-900">{initialData.created_by || 'System'}</span>
            <span className="text-gray-500 ml-2">on {new Date(initialData.created_at).toLocaleString('en-GB')}</span>
          </div>
          {initialData.updated_by && initialData.updated_at !== initialData.created_at && (
            <div className="text-right">
              <span className="text-gray-500 block text-xs uppercase font-bold tracking-wider">Last Edited By</span>
              <span className="font-medium text-blue-900">{initialData.updated_by}</span>
              <span className="text-gray-500 ml-2">on {new Date(initialData.updated_at).toLocaleString('en-GB')}</span>
            </div>
          )}
        </div>
      )}

      <div className="flex justify-between items-center pt-4 mt-6 border-t">
        <div className="flex space-x-2">
          {initialData?.id && canPrint && (
            <>
              <button
                type="button"
                onClick={() => window.open(`/vouchers/${initialData.id}/print`, '_blank')}
                className="inline-flex items-center px-4 py-2 bg-blue-50 text-blue-600 border border-blue-200 rounded hover:bg-blue-100 transition-colors font-medium"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                Print HTML
              </button>
              <button
                type="button"
                onClick={() => window.open(`/api/vouchers/${initialData.id}/pdf`, '_blank')}
                className="inline-flex items-center px-4 py-2 bg-green-50 text-green-600 border border-green-200 rounded hover:bg-green-100 transition-colors font-medium"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                </svg>
                Print PDF
              </button>
            </>
          )}
        </div>
        <div className="flex space-x-2">
          <button type="button" onClick={onCancel} className="px-4 py-2 border rounded hover:bg-gray-100 font-medium text-gray-700">Cancel</button>
          <button type="submit" disabled={isLoading} className="px-6 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 font-medium">
            {isLoading ? 'Saving...' : (initialData ? 'Update Voucher' : 'Create Voucher')}
          </button>
        </div>
      </div>
    </form>
  );
};




