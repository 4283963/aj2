import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Camera, User, Phone, Calendar, Clock, ChevronDown, Upload, CheckCircle, AlertCircle, Info } from 'lucide-react';
import axios from 'axios';

interface Student {
  id: string;
  name: string;
  className: string;
  parentId: string;
  parentName: string;
}

const API_BASE = '/api';
const CURRENT_PARENT = {
  id: 'par-001',
  name: '张爸爸',
  phone: '13800138001'
};

const relationships = ['爸爸', '妈妈', '爷爷', '奶奶', '外公', '外婆', '叔叔', '阿姨', '亲戚', '其他'];

const CreateTempAuthPage: React.FC = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<string>('');
  const [authorizedName, setAuthorizedName] = useState('');
  const [authorizedIdCard, setAuthorizedIdCard] = useState('');
  const [authorizedPhone, setAuthorizedPhone] = useState('');
  const [relationship, setRelationship] = useState('');
  const [showRelationshipPicker, setShowRelationshipPicker] = useState(false);
  const [effectiveTime, setEffectiveTime] = useState('');
  const [expireTime, setExpireTime] = useState('');
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    loadStudents();
    setDefaultTimes();
  }, []);

  const loadStudents = async () => {
    try {
      const res = await axios.get(`${API_BASE}/temp-auth/students`, {
        params: { parentId: CURRENT_PARENT.id }
      });
      if (res.data.code === 0) {
        setStudents(res.data.data);
        if (res.data.data.length > 0) {
          setSelectedStudent(res.data.data[0].id);
        }
      }
    } catch (err) {
      console.error('加载学生列表失败:', err);
    }
  };

  const setDefaultTimes = () => {
    const now = new Date();
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    
    const formatDateTime = (date: Date) => {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const hours = String(date.getHours()).padStart(2, '0');
      const minutes = String(date.getMinutes()).padStart(2, '0');
      return `${year}-${month}-${day}T${hours}:${minutes}`;
    };
    
    setEffectiveTime(formatDateTime(now));
    setExpireTime(formatDateTime(tomorrow));
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    
    if (!selectedStudent) newErrors.student = '请选择学生';
    if (!authorizedName.trim()) newErrors.name = '请输入接送人姓名';
    if (!authorizedIdCard.trim()) {
      newErrors.idCard = '请输入身份证号';
    } else if (!/(^\d{15}$)|(^\d{18}$)|(^\d{17}(\d|X|x)$)/.test(authorizedIdCard)) {
      newErrors.idCard = '身份证号格式不正确';
    }
    if (!authorizedPhone.trim()) {
      newErrors.phone = '请输入手机号';
    } else if (!/^1[3-9]\d{9}$/.test(authorizedPhone)) {
      newErrors.phone = '手机号格式不正确';
    }
    if (!relationship) newErrors.relationship = '请选择关系';
    if (!effectiveTime) newErrors.effectiveTime = '请选择生效时间';
    if (!expireTime) newErrors.expireTime = '请选择失效时间';
    if (effectiveTime && expireTime && new Date(effectiveTime) >= new Date(expireTime)) {
      newErrors.expireTime = '失效时间必须晚于生效时间';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPhotoFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;
    
    try {
      setSubmitting(true);
      
      const formData = new FormData();
      formData.append('studentId', selectedStudent);
      formData.append('parentId', CURRENT_PARENT.id);
      formData.append('parentName', CURRENT_PARENT.name);
      formData.append('parentPhone', CURRENT_PARENT.phone);
      formData.append('authorizedName', authorizedName);
      formData.append('authorizedIdCard', authorizedIdCard);
      formData.append('authorizedPhone', authorizedPhone);
      formData.append('relationship', relationship);
      formData.append('effectiveTime', effectiveTime);
      formData.append('expireTime', expireTime);
      if (photoFile) {
        formData.append('photo', photoFile);
      }
      
      const res = await axios.post(`${API_BASE}/temp-auth/authorizations`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      
      if (res.data.code === 0) {
        alert('临时授权创建成功！通行码已同步到闸机');
        navigate('/temp-auth');
      } else {
        alert(res.data.message || '创建失败，请重试');
      }
    } catch (err: any) {
      console.error('创建临时授权失败:', err);
      alert(err.response?.data?.message || '创建失败，请重试');
    } finally {
      setSubmitting(false);
    }
  };

  const maskIdCard = (idCard: string) => {
    if (idCard.length <= 8) return idCard;
    return idCard.slice(0, 4) + '**********' + idCard.slice(-4);
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      <div className="bg-white border-b sticky top-0 z-10">
        <div className="flex items-center p-4">
          <button onClick={() => navigate(-1)} className="p-2 -ml-2">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="flex-1 text-center text-lg font-semibold">添加临时授权</h1>
          <div className="w-9" />
        </div>
      </div>

      <div className="p-4 space-y-4">
        <div className="bg-white rounded-xl p-4">
          <h3 className="font-medium text-gray-800 mb-3 flex items-center gap-2">
            <User className="w-4 h-4 text-blue-500" />
            选择学生
          </h3>
          <div className="space-y-2">
            {students.map(student => (
              <label
                key={student.id}
                className={`flex items-center p-3 border rounded-lg cursor-pointer transition-colors ${
                  selectedStudent === student.id
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <input
                  type="radio"
                  name="student"
                  value={student.id}
                  checked={selectedStudent === student.id}
                  onChange={(e) => setSelectedStudent(e.target.value)}
                  className="hidden"
                />
                <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center mr-3 ${
                  selectedStudent === student.id ? 'border-blue-500' : 'border-gray-300'
                }`}>
                  {selectedStudent === student.id && (
                    <div className="w-3 h-3 bg-blue-500 rounded-full" />
                  )}
                </div>
                <div>
                  <div className="font-medium">{student.name}</div>
                  <div className="text-sm text-gray-500">{student.className}</div>
                </div>
              </label>
            ))}
          </div>
          {errors.student && <p className="text-red-500 text-sm mt-2">{errors.student}</p>}
        </div>

        <div className="bg-white rounded-xl p-4">
          <h3 className="font-medium text-gray-800 mb-3 flex items-center gap-2">
            <User className="w-4 h-4 text-green-500" />
            接送人信息
          </h3>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm text-gray-600 mb-1">姓名 *</label>
              <input
                type="text"
                value={authorizedName}
                onChange={(e) => setAuthorizedName(e.target.value)}
                placeholder="请输入接送人姓名"
                className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  errors.name ? 'border-red-500' : 'border-gray-200'
                }`}
              />
              {errors.name && <p className="text-red-500 text-sm mt-1">{errors.name}</p>}
            </div>

            <div>
              <label className="block text-sm text-gray-600 mb-1">身份证号 *</label>
              <input
                type="text"
                value={authorizedIdCard}
                onChange={(e) => setAuthorizedIdCard(e.target.value)}
                placeholder="请输入身份证号"
                maxLength={18}
                className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono ${
                  errors.idCard ? 'border-red-500' : 'border-gray-200'
                }`}
              />
              {errors.idCard && <p className="text-red-500 text-sm mt-1">{errors.idCard}</p>}
              {authorizedIdCard && !errors.idCard && (
                <p className="text-gray-400 text-xs mt-1">
                  脱敏显示: {maskIdCard(authorizedIdCard)}
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm text-gray-600 mb-1">手机号 *</label>
              <input
                type="tel"
                value={authorizedPhone}
                onChange={(e) => setAuthorizedPhone(e.target.value)}
                placeholder="请输入手机号"
                maxLength={11}
                className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  errors.phone ? 'border-red-500' : 'border-gray-200'
                }`}
              />
              {errors.phone && <p className="text-red-500 text-sm mt-1">{errors.phone}</p>}
            </div>

            <div>
              <label className="block text-sm text-gray-600 mb-1">与学生关系 *</label>
              <button
                type="button"
                onClick={() => setShowRelationshipPicker(true)}
                className={`w-full px-4 py-3 border rounded-lg text-left flex items-center justify-between ${
                  errors.relationship ? 'border-red-500' : 'border-gray-200'
                }`}
              >
                <span className={relationship ? 'text-gray-800' : 'text-gray-400'}>
                  {relationship || '请选择关系'}
                </span>
                <ChevronDown className="w-5 h-5 text-gray-400" />
              </button>
              {errors.relationship && <p className="text-red-500 text-sm mt-1">{errors.relationship}</p>}
            </div>

            <div>
              <label className="block text-sm text-gray-600 mb-2">上传照片</label>
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center cursor-pointer hover:border-blue-400 hover:bg-blue-50 transition-colors"
              >
                {photoPreview ? (
                  <div className="relative inline-block">
                    <img
                      src={photoPreview}
                      alt="预览"
                      className="w-24 h-24 object-cover rounded-lg"
                    />
                  </div>
                ) : (
                  <div>
                    <Camera className="w-10 h-10 text-gray-400 mx-auto mb-2" />
                    <p className="text-gray-500 text-sm">点击上传接送人照片</p>
                    <p className="text-gray-400 text-xs mt-1">支持 JPG、PNG 格式</p>
                  </div>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="hidden"
              />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl p-4">
          <h3 className="font-medium text-gray-800 mb-3 flex items-center gap-2">
            <Clock className="w-4 h-4 text-orange-500" />
            有效期设置
          </h3>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm text-gray-600 mb-1">生效时间 *</label>
              <input
                type="datetime-local"
                value={effectiveTime}
                onChange={(e) => setEffectiveTime(e.target.value)}
                className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  errors.effectiveTime ? 'border-red-500' : 'border-gray-200'
                }`}
              />
              {errors.effectiveTime && <p className="text-red-500 text-sm mt-1">{errors.effectiveTime}</p>}
            </div>

            <div>
              <label className="block text-sm text-gray-600 mb-1">失效时间 *</label>
              <input
                type="datetime-local"
                value={expireTime}
                onChange={(e) => setExpireTime(e.target.value)}
                className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  errors.expireTime ? 'border-red-500' : 'border-gray-200'
                }`}
              />
              {errors.expireTime && <p className="text-red-500 text-sm mt-1">{errors.expireTime}</p>}
            </div>
          </div>
        </div>

        <div className="bg-blue-50 rounded-xl p-4">
          <div className="flex items-start gap-2">
            <Info className="w-5 h-5 text-blue-500 flex-shrink-0 mt-0.5" />
            <div className="text-sm text-blue-700">
              <p className="font-medium mb-1">温馨提示</p>
              <ul className="space-y-1 text-xs text-blue-600">
                <li>• 临时通行码仅在有效期内有效</li>
                <li>• 请确保接送人照片清晰可识别</li>
                <li>• 通行码生成后将自动同步到校门口闸机</li>
                <li>• 如需撤销授权，可在授权列表中操作</li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      {showRelationshipPicker && (
        <div
          className="fixed inset-0 bg-black/50 z-50 flex items-end"
          onClick={() => setShowRelationshipPicker(false)}
        >
          <div
            className="bg-white w-full rounded-t-2xl max-h-[60vh] overflow-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b">
              <h3 className="font-semibold text-center">选择关系</h3>
            </div>
            <div className="p-4 grid grid-cols-3 gap-3">
              {relationships.map(rel => (
                <button
                  key={rel}
                  onClick={() => {
                    setRelationship(rel);
                    setShowRelationshipPicker(false);
                  }}
                  className={`py-3 rounded-lg text-sm ${
                    relationship === rel
                      ? 'bg-blue-500 text-white'
                      : 'bg-gray-100 text-gray-700'
                  }`}
                >
                  {rel}
                </button>
              ))}
            </div>
            <div className="p-4 border-t">
              <button
                onClick={() => setShowRelationshipPicker(false)}
                className="w-full py-3 bg-gray-100 text-gray-600 rounded-lg"
              >
                取消
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="fixed bottom-0 left-0 right-0 p-4 bg-white border-t safe-bottom">
        <button
          onClick={handleSubmit}
          disabled={submitting}
          className="w-full py-3 bg-blue-500 text-white rounded-xl font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          {submitting ? (
            <>
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              提交中...
            </>
          ) : (
            <>
              <CheckCircle className="w-5 h-5" />
              确认创建
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export default CreateTempAuthPage;
