import axios from 'axios';
import React, { useEffect, useState } from 'react';
import { FaArrowAltCircleLeft, FaArrowAltCircleRight } from 'react-icons/fa';
import { useParams } from 'react-router-dom';

const Edit = () => {
  const days = ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
  const func = (id) => (id.slice(0, 3).toLocaleLowerCase());
  const lower = days.map((items) => func(items));

  const [response, setResponse] = useState(null);
  const [day, setDay] = useState('sat');
  const [increase, setIncrease] = useState(0);
  const [ids, setIds] = useState(0);

  const { id } = useParams(); 

  // --- SELECTOR STATES ---
  const [selectedYear, setSelectedYear] = useState('2026');
  const [selectedTerm, setSelectedTerm] = useState('thirdTerm');

  // --- STATES ---
  const [teacherData, setTeacherData] = useState(
    days.map(dayName => ({ 
      day: func(dayName), date: '', remark: '', total: '', tajweed: '', 
      hifz: '', tajError: '', hifzError: '', toV: '', fromV: '', chapter: '' 
    }))
  );
  
  const [teacherComments, setTeacherComments] = useState({ week: '', term: '', comment: '', name: '', signature: '' });
  
  const [mgmtData, setMgmtData] = useState({
    newHifz: { starting: '', stopping: '', score: '', grade: '', remark: '' },
    prevHifz: { starting: '', stopping: '', score: '', grade: '', remark: '' },
    hodComment: ''
  });

  const [parentData, setParentData] = useState({ name: '', comment: '', date: '' });
  const [status, setStatus] = useState({ teacher: 'idle', mgmt: 'idle', parent: 'idle' });

  const getGradeAndRemark = (score) => {
    const num = parseFloat(score);
    if (num >= 75) return { Grade: "A", Remark: "EXCELLENT" };
    if (num >= 70) return { Grade: "B", Remark: "VERY GOOD" };
    if (num >= 60) return { Grade: "C", Remark: "GOOD" };
    if (num >= 50) return { Grade: "D", Remark: "PASS" };
    if (num >= 1) return { Grade: "F", Remark: "FAIL" };
    return { Grade: "--", Remark: "--" };
  };

  // --- FETCH DATA CORRECTLY ---
  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await axios.get(`https://portal-database-seven.vercel.app/student/${id}`);
        if (!res.data) throw new Error("No data received from API.");
        
        setResponse(res.data);
        
        // Initialize default year/term from response
        const currentYearBlock = res.data?.academicYears?.[0] || {};
        const availableYears = Object.keys(currentYearBlock).filter(k => k !== '_id' && /^\d+$/.test(k));
        if (availableYears.length > 0) setSelectedYear(availableYears[availableYears.length - 1]);
        if (res.data?.term) setSelectedTerm(res.data.term);

      } catch (err) {
        console.error("Fetch error:", err);
      }
    };
    if (id) fetchData();
  }, [id]);

  // --- NESTED TERM DATA EXTRACTOR ---
  const currentYearBlock = response?.academicYears?.[0] || {};
  const availableYears = Object.keys(currentYearBlock).filter(k => k !== '_id' && /^\d+$/.test(k));
  
  const activeYear = selectedYear || response?.session || availableYears[0] || '2026';
  const activeTerm = selectedTerm || response?.term || 'thirdTerm';

  const getNestedTermData = () => {
    if (!response?.academicYears) return {};
    const ay = response.academicYears?.[0];
    if (!ay) return {};
    const yearContainer = ay;
    const termContainer = yearContainer?.[activeYear] || ay?.[activeYear];
    return termContainer?.[activeTerm] || {};
  };

  const currentTermData = getNestedTermData();

  const maxRecords = Math.max(
    currentTermData?.sat?.length || 0,
    currentTermData?.sun?.length || 0,
    1
  );

  const move = () => {
    if (increase >= maxRecords - 1) {
      setIncrease(0);
    } else {
      setIncrease(prev => prev + 1);
    }
  };

  const back = () => {
    if (increase === 0) {
      setIncrease(maxRecords - 1);
    } else {
      setIncrease(prev => prev - 1);
    }
  };

  const totalScore = (hifz, hifzError, tajweed, tajError) => {
    const cal = (parseInt(hifz) || 0) + (parseInt(tajweed) || 0);
    const calErr = (parseInt(hifzError) || 0) + (parseInt(tajError) || 0);
    
    if (hifz || hifzError || tajError || tajweed) {
      return { total: cal - calErr };
    }
    return { total: "--" };
  };

  const createDataSource = (daily, k) => {
    const dayArray = currentTermData?.[daily] || [];
    const record = dayArray[increase] || {};

    const { total } = totalScore(record.hifz, record.hifzError, record.tajweed, record.tajError);
    const { Remark } = getGradeAndRemark(total);  
               
    return {
      date: record.date || '',
      remark: Remark,
      total: total,
      tajweed: record.tajweed || '', 
      hifz: record.hifz || '',
      tajError: record.tajError || '', 
      hifzError: record.hifzError || '',
      toV: record.toV || '',
      fromV: record.fromV || '',
      chapter: record.chapter || ''
    };
  };

  const managementFunc = () => {
  const daysList = ['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri'];

  const summarizeLogs = (termData) => {
    const logs = daysList
      .map(d => termData?.[d]?.[increase])
      .filter(log => log && typeof log === 'object' && (log.hifz || log.chapter || log.fromV));

    if (logs.length === 0) {
      return { starting: '--', stopping: '--', score: '--', grade: '--', remark: '--' };
    }

    const first = logs[0];
    const last = logs[logs.length - 1];

    const starting = first.chapter
      ? `${first.chapter} (v.${first.fromV || '1'})`
      : (first.fromV || '--');

    const stopping = last.chapter
      ? `${last.chapter} (v.${last.toV || 'end'})`
      : (last.toV || '--');

    const totalSum = logs.reduce((acc, log) => {
      const { total } = totalScore(log.hifz, log.hifzError, log.tajweed, log.tajError);
      return acc + (parseFloat(total) || 0);
    }, 0);

    const scoreVal = Math.round(totalSum / logs.length);
    const { Grade, Remark } = getGradeAndRemark(scoreVal);

    return {
      starting,
      stopping,
      score: String(scoreVal),
      grade: Grade ?? '--',
      remark: Remark ?? '--'
    };
  };

  const newHifz = summarizeLogs(currentTermData);

  // Use whichever previous source exists: a parallel term/bucket, or your pre* overrides
  const prevSource =
    typeof prevTermData !== 'undefined'
      ? prevTermData
      : (currentTermData?.prev ?? currentTermData?.pre);

  let prevHifz = prevSource ? summarizeLogs(prevSource) : {
    starting: '--',
    stopping: '--',
    score: '--',
    grade: '--',
    remark: '--'
  };

  // Optional fallback if previous values are stored as preScore / prevStarting / preStopping
  const preScoreRaw = currentTermData?.preScore?.[increase]?.preScore ?? currentTermData?.preScore?.[increase];
  const preStartRaw = currentTermData?.prevStarting?.[increase]?.prevStarting ?? currentTermData?.prevStarting?.[increase];
  const preStopRaw = currentTermData?.preStopping?.[increase]?.preStopping ?? currentTermData?.preStopping?.[increase];

  if (prevHifz.score === '--' && preScoreRaw !== undefined && preScoreRaw !== '') {
    const scoreNum = Number(preScoreRaw);
    const pScore = Number.isFinite(scoreNum) ? getGradeAndRemark(scoreNum) : { Grade: '--', Remark: '--' };
    prevHifz = {
      starting: preStartRaw || prevHifz.starting,
      stopping: preStopRaw || prevHifz.stopping,
      score: Number.isFinite(scoreNum) ? String(scoreNum) : '--',
      grade: pScore.Grade ?? '--',
      remark: pScore.Remark ?? '--'
    };
  }

  return {
    hodComment: currentTermData?.hodComment?.[increase]?.hodComment || '',
    newHifz,
    prevHifz
  };
};

  // --- POST HANDLER ---
  const submitToBackend = async (section) => {
    setStatus(prev => ({ ...prev, [section]: 'loading' }));
    
    try {
      const activeDayData = createDataSource(day);
      const mgmt = managementFunc();

      const response = await axios.put(
        `https://portal-database-seven.vercel.app/student/edit/${id}/${day}/${increase}`, 
        {
          year: activeYear,
          term: activeTerm,
          date: teacherData[ids]?.date || activeDayData.date,
          tajweed: teacherData[ids]?.tajweed || activeDayData.tajweed,
          hifz: teacherData[ids]?.hifz || activeDayData.hifz,
          tajError: teacherData[ids]?.tajError || activeDayData.tajError,
          hifzError: teacherData[ids]?.hifzError || activeDayData.hifzError,
          toV: teacherData[ids]?.toV || activeDayData.toV,
          fromV: teacherData[ids]?.fromV || activeDayData.fromV,
          chapter: teacherData[ids]?.chapter || activeDayData.chapter,
          weeks: teacherComments?.week || currentTermData?.weeks?.[increase]?.weeks || '',
          terms: teacherComments?.term || currentTermData?.terms?.[increase]?.terms || '', 
          teacherComment: teacherComments.comment || currentTermData?.teacherComment?.[increase]?.teacherComment || '',
          teacherName: teacherComments.name || currentTermData?.teacherName?.[increase]?.teacherName || '', 
          teacherSign: teacherComments.signature || currentTermData?.teacherSign?.[increase]?.teacherSign || '', 
          newStarting: mgmtData.newHifz.starting || mgmt.newHifz.starting,
          newStopping: mgmtData.newHifz.stopping || mgmt.newHifz.stopping,
          newScore: mgmtData.newHifz.score || mgmt.newHifz.score,
          hodComment: mgmtData.hodComment || mgmt.hodComment,
          prevStarting: mgmtData.prevHifz.starting || mgmt.prevHifz.starting,
          preStopping: mgmtData.prevHifz.stopping || mgmt.prevHifz.stopping, 
          preScore: mgmtData.prevHifz.score || mgmt.prevHifz.score,
          parentName: parentData.name || currentTermData?.parentName?.[increase]?.parentName || '',
          parentComment: parentData.comment || currentTermData?.parentComment?.[increase]?.parentComment || '',
          parentDate: parentData.date || currentTermData?.parentDate?.[increase]?.parentDate || ''
        }
      );
      
      if (response.status === 200 || response.status === 204) {
        setStatus(prev => ({ ...prev, [section]: 'success' }));
        setTimeout(() => setStatus(prev => ({ ...prev, [section]: 'idle' })), 3000);
      }
    } catch (error) {
      console.error("Submission error details:", error.response?.data || error.message);
      setStatus(prev => ({ ...prev, [section]: 'error' }));
      setTimeout(() => setStatus(prev => ({ ...prev, [section]: 'idle' })), 5000);
    }
  };

  const StatusMessage = ({ type }) => {
    if (type === 'idle') return null;
    const config = {
      loading: { text: 'Saving changes...', color: 'text-blue-600', icon: '🔄' },
      success: { text: 'Report saved successfully!', color: 'text-green-600', icon: '✅' },
      error: { text: 'Failed to save. Try again.', color: 'text-red-600', icon: '❌' }
    };
    return (
      <div className={`flex items-center gap-2 font-bold text-[12px] ${config[type].color}`}>
        <span>{config[type].icon}</span> {config[type].text}
      </div>
    );
  };

  const SubmitButton = ({ section, onClick, label }) => {
    const isIdle = status[section] === 'idle';
    return (
      <div className="flex items-center gap-4 mt-4 print:hidden">
        <button
          onClick={onClick}
          disabled={!isIdle}
          className={`px-6 py-2 rounded font-bold text-white transition-all ${
            !isIdle ? 'bg-gray-400' : 'bg-blue-800 hover:bg-blue-900'
          }`}
        >
          {status[section] === 'loading' ? 'Processing...' : label}
        </button>
        <StatusMessage type={status[section]} />
      </div>
    );
  };

  const inputClass = "w-full h-full bg-transparent text-center focus:bg-blue-50 outline-none transition-all";
  const underlineInput = "border-b border-dotted border-black px-2 focus:bg-blue-50 outline-none";

  return (
    <div className="max-w-5xl mx-auto p-8 bg-white text-[11px] leading-tight text-black font-sans">
      
      {/* --- YEAR & TERM SELECTOR BAR --- */}
      <div className="flex justify-between items-center bg-gray-100 p-4 rounded mb-6 border border-gray-300 print:hidden">
        <div className="flex items-center gap-2 font-bold">
          <label>Academic Year:</label>
          <select 
            value={activeYear} 
            onChange={(e) => { setSelectedYear(e.target.value); setIncrease(0); }}
            className="border border-gray-400 px-2 py-1 rounded bg-white outline-none cursor-pointer"
          >
            {availableYears.length > 0 ? (
              availableYears.map((yr) => <option key={yr} value={yr}>{yr}</option>)
            ) : (
              <option value="2026">2026</option>
            )}
          </select>
        </div>

        <div className="flex items-center gap-2 font-bold">
          <label>Academic Term:</label>
          <select 
            value={activeTerm} 
            onChange={(e) => { setSelectedTerm(e.target.value); setIncrease(0); }}
            className="border border-gray-400 px-2 py-1 rounded bg-white outline-none cursor-pointer"
          >
            <option value="firstTerm">First Term</option>
            <option value="secondTerm">Second Term</option>
            <option value="thirdTerm">Third Term</option>
          </select>
        </div>
      </div>

      {/* --- TEACHER SECTION --- */}
      <section className="mb-10 border-b-2 border-gray-300 pb-8">
        <h1 className="text-2xl font-bold text-center text-blue-900 mb-4 tracking-tighter">TEACHER'S WEEKLY REPORT ({activeYear} - {activeTerm.toUpperCase()})</h1>
        
        <div className="flex justify-between mb-4 font-bold text-[12px]">
          <div className="font-bold text-center">Week <input className={underlineInput} value={increase + 1} /> الأسبوع</div>
          <div style={{ paddingRight:"50px"}} className="cursor-pointer" onClick={()=>back()}><FaArrowAltCircleLeft/></div>
          <div style={{ paddingRight:"50px"}} className="cursor-pointer" onClick={()=>move()}><FaArrowAltCircleRight/></div>
          <div className="font-bold text-center">Term <input className={underlineInput} value={teacherComments.term || selectedTerm} /> الفترة</div>
        </div>

        <table className="w-full border-collapse border border-black mb-4">
          <thead className="bg-gray-100 uppercase text-[9px]">
            <tr className="h-12">
              <th className="border border-black p-1">التاريخ<br/>Date</th>
              <th className="border border-black p-1">التقدير<br/>Remark</th>
              <th className="border border-black p-1 w-12">مجموع<br/>Total (100)</th>
              <th className="border border-black p-1">درجة التجويد<br/>Tajweed (30)</th>
              <th className="border border-black p-1">درجة الحفظ<br/>Hifz (70)</th>
              <th className="border border-black p-1">أخطاء تجويدية<br/>Tajweed Rule</th>
              <th className="border border-black p-1">أخطاء حفظية<br/>Hifz Point</th>
              <th className="border border-black p-1">إلى آية<br/>To Verse</th>
              <th className="border border-black p-1">من آية<br/>From Verse</th>
              <th className="border border-black p-1">سورة<br/>Chapters</th>
              <th className="border border-black p-1 bg-gray-200 uppercase">Days<br/>الأيام</th>
            </tr>
          </thead>
          <tbody>
            {teacherData.map((row, idx) => {
              const dataSource = createDataSource(row.day, idx);
              return (
                <tr key={idx} className="h-8">
                  {['date', 'remark', 'total', 'tajweed', 'hifz', 'tajError', 'hifzError', 'toV', 'fromV', 'chapter'].map((field) => (
                    <td key={field} className="border border-black">
                      <input 
                        type={field === "date" ? "date" : "text"} 
                        className={inputClass} 
                        value={row[field] || dataSource[field] || ''}
                        onChange={(e) => {
                          const updated = [...teacherData];
                          updated[idx][field] = e.target.value;
                          setTeacherData(updated);
                          setIds(idx);
                        }} 
                      />
                    </td>
                  ))}
                  <td 
                    onClick={() => setDay(row.day)} 
                    className={`border border-black font-bold text-center cursor-pointer transition-all ${
                      day === row.day ? "bg-blue-600 text-white" : "bg-gray-50 text-black hover:bg-gray-200"
                    }`}
                  >
                    {row.day.toUpperCase()}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="grid grid-cols-2 gap-y-4 mb-4">
          <div className="col-span-2 font-bold text-center">Teacher's Comments: <input className="w-3/4 border-b border-black outline-none" value={teacherComments.comment || currentTermData?.teacherComment?.[increase]?.teacherComment || ''} onChange={e => setTeacherComments({...teacherComments, comment: e.target.value})} /> ملاحظات المعلم</div>
          <div className="font-bold text-center">Signature: <input className={underlineInput} value={teacherComments.signature || currentTermData?.teacherSign?.[increase]?.teacherSign || ''} onChange={e => setTeacherComments({...teacherComments, signature: e.target.value})} /> التوقيع</div>
          <div className="font-bold text-center">Teacher's Name: <input className={underlineInput} value={teacherComments.name || currentTermData?.teacherName?.[increase]?.teacherName || ''} onChange={e => setTeacherComments({...teacherComments, name: e.target.value})} /> اسم المعلم</div>
        </div>
        <SubmitButton section="teacher" label="Submit Teacher Report" onClick={() => submitToBackend('teacher')} />
      </section>

      {/* --- MANAGEMENT SECTION --- */}
      <section className="mb-10 border-b-2 border-gray-300 pb-8">
        <h2 className="text-xl font-bold text-center text-blue-900 mb-4 uppercase">Management Weekly Report</h2>
        <table className="w-full border-collapse border border-black text-center mb-4">
          <thead className="bg-gray-100 h-10 uppercase text-[9px]">
            <tr>
              <th className="border border-black p-1">التطبيق<br/>Remark</th>
              <th className="border border-black p-1">الدرجة<br/>Grade</th>
              <th className="border border-black p-1">النتيجة<br/>Score</th>
              <th className="border border-black p-1">الإنتهاء<br/>Stopping</th>
              <th className="border border-black p-1">الإبتداء<br/>Starting</th>
              <th className="border border-black p-1 bg-gray-200 w-40 font-bold">الموضوع<br/>Topic</th>
            </tr>
          </thead>
          <tbody>
            {[{l:'الحفظ الجديد New Hifz', k:'newHifz'}, {l:'الحفظ السابق Prev Hifz', k:'prevHifz'}].map((topic) => (
              <tr key={topic.k} className="h-12">
                {['remark', 'grade', 'score', 'stopping', 'starting'].map(field => (
                  <td key={field} className="border border-black">
                    <input className={inputClass} readOnly value={managementFunc()[topic.k][field] || ''} />
                  </td>
                ))}
                <td className="border border-black font-bold bg-gray-50 text-[10px]">{topic.l}</td>
              </tr>
            ))}
          </tbody>
        </table>
        
        <div className="mb-4 font-bold text-center">
          Qur'an HOD's Comment: <input className="w-3/4 border-b border-black outline-none font-normal" value={mgmtData.hodComment || currentTermData?.hodComment?.[increase]?.hodComment || ''} onChange={e => setMgmtData({...mgmtData, hodComment: e.target.value})} /> ملاحظات رئيس القسم
        </div>
        <SubmitButton section="mgmt" label="Submit Management Report" onClick={() => submitToBackend('mgmt')} />
      </section>

      {/* --- PARENT SECTION --- */}
      <section className="mb-6">
        <h2 className="text-xl font-bold text-center text-blue-900 mb-4 uppercase">Parent/Guardian's Weekly Report</h2>
        <p className="mb-4 leading-relaxed text-[12px] italic text-gray-800">
          I, <input className={underlineInput} value={parentData.name || currentTermData?.parentName?.[increase]?.parentName || ''} onChange={e => setParentData({...parentData, name: e.target.value})} /> the Parent/Guardian of the above named pupil/ward hereby certified that, I listened, observed and supervised my child's/ward's progress for this week in comparison with the school report and Allah is my witness.
        </p>
        <div className="space-y-4 mb-4">
          <div className="font-bold text-center">Parent/Guardian's Comment: <input className="w-2/3 border-b border-black outline-none font-normal" value={parentData.comment || currentTermData?.parentComment?.[increase]?.parentComment || ''} onChange={e => setParentData({...parentData, comment: e.target.value})} /></div>
          <div className="font-bold text-center">Sign/Date: <input className={underlineInput} type="date" value={parentData.date || currentTermData?.parentDate?.[increase]?.parentDate || ''} onChange={e => setParentData({...parentData, date: e.target.value})} /></div>
        </div>
        <SubmitButton section="parent" label="Submit Parent Report" onClick={() => submitToBackend('parent')} />
      </section>

      {/* --- GRADING KEY --- */}
      <div className="flex w-full border border-black text-center font-bold text-[10px] uppercase mt-10 bg-gray-50">
        <div className="flex-1 border-r border-black p-2">70-100 EXCELLENT (A)</div>
        <div className="flex-1 border-r border-black p-2">60-69 VERY GOOD (B)</div>
        <div className="flex-1 border-r border-black p-2">50-59 GOOD (C)</div>
        <div className="flex-1 border-r border-black p-2">40-49 PASS (D)</div>
        <div className="flex-1 p-2">0-39 FAIL (F)</div>
      </div>
    </div>
  );
};

export default Edit;